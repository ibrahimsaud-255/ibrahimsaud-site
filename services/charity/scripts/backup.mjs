#!/usr/bin/env node
/**
 * نسخة «نظام الجمعيات» (Neon، فرع production) — يستدعيه scripts/backup/backup.mjs مع نسخته اليوميّة،
 * فتُحفظ داخل مجلّد اليوم نفسه على الهاردسك وتدور معه (٣٠ يوماً + ١٢ شهراً).
 *
 *   node services/charity/scripts/backup.mjs --out <مجلّد>      ← يكتب، ويطبع ملخّصاً JSON في آخر سطر
 *   node services/charity/scripts/backup.mjs --out <مجلّد> --dry-run
 *
 * ما يُحفظ:
 *   الجداول/<جدول>.json.gz   كلّ جداول public (الجمعيّات، الأعضاء، السندات، القيود، المستفيدون…)
 *   المستخدمون.json.gz       neon_auth."user" بلا كلمات مرور (المعرّف والبريد والاسم) — لإعادة الربط عند الاسترجاع
 *   الملفّات/…               نسخة حاوية media (صور ومرفقات الجمعيّات)
 * الأسرار من services/charity/.env.production (خارج git): DATABASE_URL + مفاتيح S3 للفرع.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { S3Client, ListObjectsV2Command, GetObjectCommand } from "@aws-sdk/client-s3";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const OUT = args[args.indexOf("--out") + 1];
const DRY = args.includes("--dry-run");
if (!OUT || args.indexOf("--out") < 0) { console.error("الاستخدام: --out <مجلّد>"); process.exit(2); }

const env = Object.fromEntries(fs.readFileSync(path.join(HERE, "../.env.production"), "utf8").split("\n")
  .filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, "")]; }));

const gz = (o) => zlib.gzipSync(Buffer.from(JSON.stringify(o)));
function write(rel, buf) {
  if (DRY) return;
  const dest = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest + ".partial", buf);
  fs.renameSync(dest + ".partial", dest);
}

const summary = { tables: 0, rows: 0, users: 0, files: { total: 0, downloaded: 0 } };
const db = new pg.Client({ connectionString: (env.DATABASE_URL_UNPOOLED || env.DATABASE_URL).replace("sslmode=require", "sslmode=verify-full") });
await db.connect();
try {
  const { rows: tables } = await db.query(
    `select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`);
  for (const { table_name: t } of tables) {
    const { rows } = await db.query(`select * from public.${pg.escapeIdentifier(t)}`);
    write(path.join("الجداول", `${t}.json.gz`), gz(rows));
    summary.tables++; summary.rows += rows.length;
  }
  if (!tables.some((x) => x.table_name === "orgs")) throw new Error("جدول orgs غير موجود — النسخة مرفوضة");
  const { rows: users } = await db.query(`select id, email, name, "emailVerified", "createdAt" from neon_auth."user"`);
  write("المستخدمون.json.gz", gz(users));
  summary.users = users.length;
} finally { await db.end(); }

// نسخة حاوية media كاملة داخل مجلّد اليوم (الصور مضغوطة وصغيرة؛ إن كبرت الحاوية تُحوَّل لمرآة تراكميّة).
const s3 = new S3Client({
  forcePathStyle: true, region: env.AWS_REGION, endpoint: env.AWS_ENDPOINT_URL_S3,
  credentials: { accessKeyId: env.AWS_ACCESS_KEY_ID, secretAccessKey: env.AWS_SECRET_ACCESS_KEY },
});
let token;
do {
  const page = await s3.send(new ListObjectsV2Command({ Bucket: "media", ContinuationToken: token }));
  for (const o of page.Contents || []) {
    summary.files.total++;
    const rel = path.join("الملفّات", ...o.Key.split("/"));
    if (DRY) continue;
    const r = await s3.send(new GetObjectCommand({ Bucket: "media", Key: o.Key }));
    write(rel, Buffer.from(await r.Body.transformToByteArray()));
    summary.files.downloaded++;
  }
  token = page.IsTruncated ? page.NextContinuationToken : undefined;
} while (token);

console.log(JSON.stringify(summary));
