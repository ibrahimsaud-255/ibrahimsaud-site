#!/usr/bin/env node
/**
 * نسخة النظام الداخليّ (Supabase مشروع rrerwhhxrjyzmnnjsfev) → هاردسك My Cloud.
 * يشغّله launchd كلّ ساعة؛ لا يعتمد على كلود ولا على أيّ خدمة خارجيّة غير Supabase.
 *
 *   كلّ تشغيل  : لقطة app_state (العملاء، الفواتير، المشاريع…) إن تغيّرت منذ آخر لقطة
 *   أوّل تشغيل في اليوم: كلّ جداول public كـJSON + مرآة حاويات التخزين (+ pg_dump إن وُجد DATABASE_URL)
 *
 *   node scripts/backup/backup.mjs              # التشغيل العاديّ
 *   node scripts/backup/backup.mjs --daily      # يفرض النسخة اليوميّة الآن
 *   node scripts/backup/backup.mjs --dry-run    # يفحص الاتّصال والهاردسك ولا يكتب شيئاً
 *
 * الأسرار في ~/.config/ibrahimsaud/backup.env (خارج الريبو، لا تُرفع ولا تُنشر):
 *   SUPABASE_SERVICE_ROLE_KEY  (مطلوب) قراءة الجداول متجاوزاً RLS، وتنزيل الحاويات الخاصّة
 *   DATABASE_URL               (اختياريّ) نسخة pg_dump كاملة قابلة للاسترجاع بالمخطّط والسياسات
 *   HC_PING_URL                (اختياريّ) رابط healthchecks.io: ينبّهك بالإيميل إن انقطعت النسخ
 * التفاصيل والاسترجاع: scripts/backup/README.md
 */
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";

const SUPABASE_URL = "https://rrerwhhxrjyzmnnjsfev.supabase.co";
const ENV_FILE = process.env.IS_BACKUP_ENV ?? path.join(os.homedir(), ".config/ibrahimsaud/backup.env");
const STATE_FILE = path.join(os.homedir(), ".config/ibrahimsaud/backup-state.json");
const VOLUME = process.env.IS_BACKUP_VOLUME ?? "/Volumes/ibrahimsaud";
const ROOT = process.env.IS_BACKUP_DIR ?? path.join(VOLUME, "ابراهيم_سعود", "نسخ_النظام");
const KEEP_HOURLY = 24 * 14; // أسبوعان من اللقطات الساعيّة (لا تُكتب إلا عند التغيير)
const KEEP_DAILY = 30;
const KEEP_MONTHLY = 12;
const STALE_HOURS = 72; // تنبيه محلّيّ إن مرّت ٣ أيّام بلا نسخة يوميّة ناجحة

const args = new Set(process.argv.slice(2));
const DRY = args.has("--dry-run");
const FORCE_DAILY = args.has("--daily");

// SMB على My Cloud يحتاج تهجئة NFD للأسماء التي فيها همزة، وإلّا يتعذّر فتحها من الماك.
const nas = (...p) => path.join(...p).normalize("NFD");
const log = (...m) => console.log(new Date().toISOString(), ...m);
const warn = (...m) => console.warn(new Date().toISOString(), "⚠️", ...m);

const riyadh = (opts) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", hourCycle: "h23", ...opts }).format(new Date());
const today = () => riyadh({ year: "numeric", month: "2-digit", day: "2-digit" });
const hourStamp = () => `${today()}_${riyadh({ hour: "2-digit" }).padStart(2, "0")}`;

function readEnv() {
  const env = {};
  if (!fs.existsSync(ENV_FILE)) return env;
  for (const line of fs.readFileSync(ENV_FILE, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[2]) env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
  }
  return env;
}

const readState = () => { try { return JSON.parse(fs.readFileSync(STATE_FILE, "utf8")); } catch { return {}; } };
function writeState(s) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2));
}

/** إشعار في مركز إشعارات الماك (يظهر حتى لو كان التشغيل من launchd). */
function notify(title, message) {
  const q = (s) => JSON.stringify(String(s).slice(0, 200));
  spawnSync("osascript", ["-e", `display notification ${q(message)} with title ${q(title)} sound name "Basso"`]);
}

async function ping(env, kind, body = "") {
  if (!env.HC_PING_URL || DRY) return;
  try {
    await fetch(`${env.HC_PING_URL.replace(/\/$/, "")}${kind ? `/${kind}` : ""}`, { method: "POST", body: body.slice(0, 10000) });
  } catch (e) {
    warn(`تعذّر إرسال نبضة healthchecks: ${e.message}`);
  }
}

/** الهاردسك مركّب فعلاً (لا مجلّد فارغ صنعه الماك مكانه). */
function nasMounted() {
  try {
    if (fs.statSync(VOLUME).dev === fs.statSync(path.dirname(VOLUME)).dev) return false;
    fs.accessSync(VOLUME, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function api(env) {
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  return async (p, init = {}) => {
    const res = await fetch(`${SUPABASE_URL}${p}`, { ...init, headers: { ...headers, ...(init.headers ?? {}) } });
    if (!res.ok) throw new Error(`${p.split("?")[0]} → HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    return res;
  };
}

/** كتابة عبر ملفّ مؤقّت ثمّ إعادة تسمية، فلا تبقى نسخة مبتورة باسم سليم. */
function writeAtomic(dest, buf) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(`${dest}.partial`, buf);
  if (fs.statSync(`${dest}.partial`).size !== buf.length) throw new Error(`الكتابة إلى ${dest} ناقصة`);
  fs.renameSync(`${dest}.partial`, dest);
}

/** يُبقي أحدث keep عنصراً يطابق النمط (الأسماء مؤرّخة فالترتيب الأبجديّ زمنيّ). */
function rotate(dir, re, keep) {
  if (!fs.existsSync(dir)) return;
  const items = fs.readdirSync(dir).filter((f) => re.test(f.normalize("NFC"))).sort();
  for (const f of items.slice(0, Math.max(0, items.length - keep))) {
    log(`تدوير: حذف ${path.basename(dir)}/${f}`);
    if (!DRY) fs.rmSync(path.join(dir, f), { recursive: true, force: true });
  }
}

// ───────────── كلّ ساعة: app_state

async function snapshotAppState(get, state, status) {
  const rows = await (await get("/rest/v1/app_state?select=*&order=updated_at.desc")).json();
  if (!Array.isArray(rows) || rows.length === 0) throw new Error("app_state فارغ — لن أكتب لقطة فارغة");
  const json = JSON.stringify(rows);
  const hash = crypto.createHash("sha256").update(json).digest("hex");
  const latest = rows[0].updated_at;
  status.appState = { rows: rows.length, bytes: json.length, updatedAt: latest };
  if (state.appStateHash === hash) {
    status.appState.changed = false;
    log(`app_state بلا تغيير منذ آخر لقطة (آخر تعديل ${latest})`);
    return;
  }
  const name = `app_state-${hourStamp()}.json.gz`;
  status.appState.changed = true;
  status.appState.file = name;
  log(`app_state: ${rows.length} صفّ · ${(json.length / 1e6).toFixed(2)} MB → ${name}`);
  if (DRY) return;
  writeAtomic(nas(ROOT, "ساعي", name), zlib.gzipSync(json, { level: 9 }));
  rotate(nas(ROOT, "ساعي"), /^app_state-.*\.json\.gz$/, KEEP_HOURLY);
  state.appStateHash = hash;
}

// ───────────── أوّل تشغيل في اليوم: الجداول + الحاويات (+ pg_dump)

async function exportTables(get, dir, status) {
  const spec = await (await get("/rest/v1/", { headers: { Accept: "application/openapi+json" } })).json();
  const tables = Object.keys(spec.definitions ?? {}).sort();
  if (!tables.length) throw new Error("لم أجد جداول في واجهة REST");
  const out = (status.tables = {});
  for (const t of tables) {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const page = await (await get(`/rest/v1/${encodeURIComponent(t)}?select=*`, { headers: { Range: `${from}-${from + 999}`, "Range-Unit": "items" } })).json();
      rows.push(...page);
      if (page.length < 1000) break;
    }
    out[t] = rows.length;
    if (!DRY) writeAtomic(nas(dir, "الجداول", `${t}.json.gz`), zlib.gzipSync(JSON.stringify(rows), { level: 9 }));
  }
  if (!out.app_state) throw new Error("نسخة الجداول بلا app_state — مرفوضة");
  log(`الجداول: ${tables.length} جدول · ${Object.values(out).reduce((a, b) => a + b, 0)} صفّ`);
}

/** مرآة كلّ الحاويات: الجديد والمعدّل فقط؛ ما يُحذف من Supabase يبقى هنا عمداً (نسخة لا مزامنة). */
async function mirrorStorage(get, status) {
  const buckets = await (await get("/storage/v1/bucket")).json();
  const dir = nas(ROOT, "التخزين");
  const manifestPath = path.join(dir, "manifest.json");
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : {};
  const s = (status.storage = { buckets: buckets.length, objects: 0, downloaded: 0, unchanged: 0, failed: 0 });

  async function walk(bucket, prefix) {
    const files = [];
    for (let offset = 0; ; offset += 100) {
      const page = await (await get(`/storage/v1/object/list/${bucket}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prefix, limit: 100, offset, sortBy: { column: "name", order: "asc" } }),
      })).json();
      for (const o of page) {
        const full = prefix ? `${prefix}/${o.name}` : o.name;
        if (o.id === null) files.push(...(await walk(bucket, full))); // مجلّد
        else files.push({ name: full, stamp: `${o.updated_at ?? o.created_at}|${o.metadata?.size ?? ""}` });
      }
      if (page.length < 100) break;
    }
    return files;
  }

  for (const b of buckets) {
    for (const o of await walk(b.id, "")) {
      s.objects++;
      const id = `${b.id}/${o.name}`;
      if (o.name.split("/").some((seg) => seg === ".." || seg === "")) { warn(`اسم غير آمن، تخطّي: ${id}`); s.failed++; continue; }
      const dest = nas(dir, b.id, o.name);
      if (manifest[id] === o.stamp && fs.existsSync(dest)) { s.unchanged++; continue; }
      if (DRY) { s.downloaded++; continue; }
      try {
        const enc = o.name.split("/").map(encodeURIComponent).join("/");
        writeAtomic(dest, Buffer.from(await (await get(`/storage/v1/object/${b.id}/${enc}`)).arrayBuffer()));
        manifest[id] = o.stamp;
        s.downloaded++;
      } catch (e) {
        warn(`تعذّر تنزيل ${id}: ${e.message}`);
        s.failed++;
      }
    }
  }
  if (!DRY) writeAtomic(manifestPath, Buffer.from(JSON.stringify(manifest, null, 1)));
  log(`التخزين: ${s.buckets} حاوية · ${s.objects} ملفّ · نُزّل ${s.downloaded} · بلا تغيير ${s.unchanged} · فشل ${s.failed}`);
  if (s.failed) throw new Error(`${s.failed} ملفّ تخزين لم يُنزَّل`);
}

/** pg_dump بإصدار ≥ إصدار الخادم (١٧)؛ نفس مواقع البحث في سكربت حروف. */
function findPgDump() {
  const dirs = [process.env.PG_BIN, path.join(os.homedir(), ".local/pgsql/Postgres.app/Contents/Versions/latest/bin"),
    "/Applications/Postgres.app/Contents/Versions/latest/bin", "/opt/homebrew/opt/libpq/bin", "/usr/local/opt/libpq/bin"];
  for (const d of dirs.filter(Boolean)) {
    const bin = path.join(d, "pg_dump");
    if (!fs.existsSync(bin)) continue;
    const major = Number((spawnSync(bin, ["--version"], { encoding: "utf8" }).stdout ?? "").match(/(\d+)\.\d+/)?.[1]);
    if (major >= 17) return { pgDump: bin, pgRestore: path.join(d, "pg_restore") };
  }
  throw new Error("يلزم pg_dump 17 أو أحدث (انظر README سكربت حروف)");
}

function pgDump(url, dir, status) {
  const { pgDump: bin, pgRestore } = findPgDump();
  const u = new URL(url);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "is-backup-"));
  const local = path.join(work, "db.dump");
  try {
    const r = spawnSync(bin, ["--format=custom", "--compress=9", "--no-password", "--lock-wait-timeout=60s", "--file", local], {
      encoding: "utf8",
      env: {
        ...process.env, PGHOST: u.hostname, PGPORT: u.port || "5432", PGUSER: decodeURIComponent(u.username),
        PGPASSWORD: decodeURIComponent(u.password), PGDATABASE: u.pathname.slice(1) || "postgres", PGSSLMODE: "require",
        PGOPTIONS: "-c default_transaction_read_only=on", PGAPPNAME: "ibrahimsaud-backup",
      },
    });
    if (r.status !== 0) throw new Error(`pg_dump فشل: ${(r.stderr ?? "").trim().slice(0, 300)}`);
    const list = spawnSync(pgRestore, ["--list", local], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    const data = (list.stdout ?? "").split("\n").filter((l) => / TABLE DATA public /.test(l)).length;
    if (list.status !== 0 || data === 0) throw new Error("نسخة pg_dump لا تُقرأ أو بلا بيانات");
    status.pgDump = { bytes: fs.statSync(local).size, tableData: data };
    log(`pg_dump: ${(status.pgDump.bytes / 1e6).toFixed(1)} MB · ${data} جدول ببيانات`);
    if (!DRY) writeAtomic(nas(dir, "db.dump"), fs.readFileSync(local));
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

/** «نظام الجمعيات» على Neon: services/charity/scripts/backup.mjs (أسراره في services/charity/.env.production). */
function charityBackup(work, status) {
  const script = path.join(process.cwd(), "services/charity/scripts/backup.mjs");
  if (!fs.existsSync(path.join(process.cwd(), "services/charity/.env.production"))) { status.charity = { skipped: "لا .env.production" }; return; }
  const r = spawnSync(process.execPath, [script, "--out", path.join(work, "نظام_الجمعيات"), ...(DRY ? ["--dry-run"] : [])],
    { encoding: "utf8", timeout: 15 * 60e3, env: { ...process.env, NODE_NO_WARNINGS: "1" } });
  if (r.status !== 0) { status.charity = { error: (r.stderr || r.error?.message || "فشل").trim().slice(-300) }; return; }
  try { status.charity = JSON.parse(r.stdout.trim().split("\n").pop()); } catch { status.charity = { ok: true }; }
  log(`نظام الجمعيات: ${status.charity.tables} جدول · ${status.charity.rows} صفّ · ${status.charity.files?.total ?? 0} ملفّ`);
}

async function daily(get, env, status) {
  const day = today();
  const work = nas(ROOT, "يومي", `${day}.partial`);
  const final = nas(ROOT, "يومي", day);
  if (!DRY) { fs.rmSync(work, { recursive: true, force: true }); fs.mkdirSync(work, { recursive: true }); }
  await exportTables(get, work, status);
  if (env.DATABASE_URL) pgDump(env.DATABASE_URL, work, status);
  await mirrorStorage(get, status);
  charityBackup(work, status);   // «نظام الجمعيات» (Neon) داخل مجلّد اليوم نفسه — فشله لا يُسقط اليوميّة
  if (DRY) return;
  fs.rmSync(final, { recursive: true, force: true });
  fs.renameSync(work, final);
  // نسخة الشهر = أوّل نسخة يوميّة ناجحة فيه.
  const month = nas(ROOT, "شهري", day.slice(0, 7));
  if (!fs.existsSync(month)) {
    fs.mkdirSync(path.dirname(month), { recursive: true });
    fs.cpSync(final, month, { recursive: true });
    log(`نسخة الشهر: ${day.slice(0, 7)}`);
  }
  rotate(nas(ROOT, "يومي"), /^\d{4}-\d{2}-\d{2}$/, KEEP_DAILY);
  rotate(nas(ROOT, "شهري"), /^\d{4}-\d{2}$/, KEEP_MONTHLY);
}

async function main() {
  const env = readEnv();
  const state = readState();
  const hoursSince = (iso) => (iso ? (Date.now() - Date.parse(iso)) / 36e5 : Infinity);

  if (!env.SUPABASE_SERVICE_ROLE_KEY) {
    const msg = `أضف SUPABASE_SERVICE_ROLE_KEY في ${ENV_FILE}`;
    console.error(new Date().toISOString(), "❌", msg);
    if (!DRY && hoursSince(state.lastAlert) > 12) { notify("نسخة النظام متوقّفة", msg); state.lastAlert = new Date().toISOString(); writeState(state); }
    return 1;
  }
  if (!nasMounted()) {
    log(`الهاردسك غير مركّب (${VOLUME}) — تخطّي.`);
    if (!DRY && hoursSince(state.lastDailyOk) > STALE_HOURS && hoursSince(state.lastAlert) > 24) {
      notify("نسخة النظام", "مرّت ٣ أيّام بلا نسخة: الهاردسك غير موصول بهذا الجهاز");
      state.lastAlert = new Date().toISOString();
      writeState(state);
    }
    return 0;
  }

  const lock = path.join(os.tmpdir(), "ibrahimsaud-backup.lock");
  try { fs.writeFileSync(lock, String(process.pid), { flag: "wx" }); } catch {
    let alive = false;
    try { process.kill(Number(fs.readFileSync(lock, "utf8")), 0); alive = true; } catch {}
    if (alive) { log("نسخة أخرى تعمل"); return 0; }
    fs.writeFileSync(lock, String(process.pid));
  }

  const get = api(env);
  const status = { at: new Date().toISOString(), host: os.hostname(), dryRun: DRY };
  const errors = [];
  try {
    if (!DRY) fs.mkdirSync(nas(ROOT), { recursive: true });
    try { await snapshotAppState(get, state, status); } catch (e) { errors.push(`app_state: ${e.message}`); }

    const dueDaily = FORCE_DAILY || state.lastDailyDay !== today();
    if (dueDaily) {
      try {
        await daily(get, env, status);
        if (!DRY) { state.lastDailyDay = today(); state.lastDailyOk = new Date().toISOString(); }
        status.daily = "ok";
        if (status.charity?.error) errors.push(`نظام الجمعيات: ${status.charity.error}`);
      } catch (e) {
        status.daily = "failed";
        errors.push(`اليوميّة: ${e.message}`);
      }
    }
    status.errors = errors;
    if (!DRY) {
      writeAtomic(nas(ROOT, "status.json"), Buffer.from(JSON.stringify(status, null, 2)));
      writeState(state);
    }
  } finally {
    fs.rmSync(lock, { force: true });
  }

  if (errors.length) {
    for (const e of errors) console.error(new Date().toISOString(), "❌", e);
    if (!DRY) notify("فشلت نسخة النظام", errors[0]);
    await ping(env, "fail", errors.join("\n"));
    return 1;
  }
  if (status.daily === "ok") await ping(env, "", `يوميّة ${today()} سليمة`);
  return 0;
}

process.exitCode = await main();
