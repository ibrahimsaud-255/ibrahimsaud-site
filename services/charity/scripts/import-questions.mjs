// يستورد بنك أسئلة الألعاب (JSONL) إلى game_questions على دفعات — دون طباعة رابط الاتّصال.
//   node scripts/import-questions.mjs <staging|production> <file.jsonl>
import { readFileSync } from "node:fs";
import pg from "pg";
const [, , branch, file] = process.argv;
if (!["staging", "production"].includes(branch) || !file) { console.error("الاستخدام: <staging|production> <file.jsonl>"); process.exit(2); }
const env = Object.fromEntries(readFileSync(new URL(`../.env.${branch}`, import.meta.url), "utf8")
  .split("\n").filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, "")]; }));
const rows = readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const c = new pg.Client({ connectionString: env.DATABASE_URL_UNPOOLED.replace("sslmode=require", "sslmode=verify-full") });
await c.connect();
const cols = ["id", "src", "book", "grade", "subject", "subj_ar", "sem", "chapter", "letter", "q", "opts", "ci", "ans", "topic", "diff"];
let done = 0;
try {
  for (let i = 0; i < rows.length; i += 800) {
    const batch = rows.slice(i, i + 800), vals = [], ph = [];
    batch.forEach((r, k) => { ph.push("(" + cols.map((_, j) => "$" + (k * cols.length + j + 1)).join(",") + ")"); cols.forEach((col) => vals.push(col === "opts" ? (r.opts ? JSON.stringify(r.opts) : null) : r[col] ?? (col === "ci" ? null : ""))); });
    await c.query(`insert into game_questions(${cols.join(",")}) values ${ph.join(",")} on conflict (id) do update set ${cols.slice(1).map((x) => `${x}=excluded.${x}`).join(",")}`, vals);
    done += batch.length; if (done % 8000 < 800) console.log(done);
  }
  console.log("OK", done);
} catch (e) { console.error("ERROR:", e.message); process.exitCode = 1; } finally { await c.end(); }
