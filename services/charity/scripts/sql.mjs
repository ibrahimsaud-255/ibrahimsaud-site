// تشغيل SQL على فرع Neon دون طباعة رابط الاتّصال.
//   node scripts/sql.mjs <staging|production> "select 1"      ← استعلام
//   node scripts/sql.mjs <staging|production> -f file.sql      ← ملفّ كامل
import { readFileSync } from "node:fs";
import pg from "pg";
const [, , branch, a, b] = process.argv;
if (!["staging", "production"].includes(branch)) { console.error("الفرع: staging أو production"); process.exit(2); }
const env = Object.fromEntries(readFileSync(new URL(`../.env.${branch}`, import.meta.url), "utf8")
  .split("\n").filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, "")]; }));
const sql = a === "-f" ? readFileSync(b, "utf8") : a;
const c = new pg.Client({ connectionString: env.DATABASE_URL_UNPOOLED.replace("sslmode=require", "sslmode=verify-full") });
await c.connect();
try {
  const r = await c.query(sql);
  for (const x of [].concat(r)) if (x.rows?.length) console.log(JSON.stringify(x.rows, null, 0));
  console.log("OK");
} catch (e) { console.error("SQL ERROR:", e.message, e.position ? `@${e.position}` : "", e.where || ""); process.exitCode = 1; }
finally { await c.end(); }
