// neon.ts — خدمات «نظام الجمعيات» على Neon (مشروع old-hill-68244483، فرانكفورت).
//   auth     : تسجيل الدخول (Managed Better Auth) — مستخدمو الجمعيّات وموظّفوها
//   dataApi  : واجهة PostgREST — الواجهة تكلّم القاعدة مباشرةً والحماية بـRLS (schema.sql)
//   buckets  : media — صور ومرفقات الجمعيّات (قراءة عامّة بمفاتيح عشوائيّة، الكتابة عبر الدالّة فقط)
//   functions: api — رفع الملفّات + الاشتراك (تلر) ؛ تتحقّق من JWT ومن جمعيّة المستخدم
// الفروع: production (الإنتاج) و staging (التجربة — دائم، لا ينتهي).
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: true,
  dataApi: true,
  functions: {
    api: { name: "Charity API", source: "./functions/api.ts" },
  },
  buckets: {
    media: { access: "public_read" },
  },
  // كلّ دقيقة: إشعارات «جوّالي» (الأذان بتوقيت مدينة الموسم، النشاط القادم، الأخبار، العملات) — api.ts ‏/cron
  triggers: {
    "push-tick": { type: "schedule", function: "api", cron: "* * * * *", functionPath: "/cron" },
  },
  branch: (branch) => {
    if (branch.isDefault || branch.exists) return {};
    // فرع التجربة يبقى؛ أيّ فرع مؤقّت آخر ينتهي بعد أسبوع
    return branch.name === "staging" ? {} : { ttl: "7d" };
  },
});
