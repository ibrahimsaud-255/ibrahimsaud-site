import type { Metadata } from "next";
import LegalPage, { type LegalSection } from "@/components/v2/LegalPage";
import { site } from "@/lib/site";

// سياسة الخصوصيّة (١٦ ديسمبر ٢٠٢٦): تغطّي الموقع والمتجر و«أستوديو النشر» (تطبيق تيك توك «Ibrahim Saud Studio»).
// تيك توك يطلب رابطها في إعداد التطبيق. أيّ تغيير في ما يجمعه الموقع أو الأستوديو لازم ينعكس هنا.
export const metadata: Metadata = {
  title: "سياسة الخصوصيّة | إبراهيم سعود",
  description: "وش نجمع من بيانات في موقع إبراهيم سعود ومتجره وأستوديو النشر، وكيف نستخدمها ونحميها.",
  alternates: { canonical: "https://ibrahimsaud.com/privacy/" },
};

const UPDATED = "١٦ ديسمبر ٢٠٢٦";
const mail = site.email;

const ar: LegalSection[] = [
  { h: "من نحن", p: [`هذا موقع إبراهيم سعود (ibrahimsaud.com) في الرياض، المملكة العربيّة السعوديّة. لأيّ سؤال عن بياناتك راسلنا على ${mail}.`] },
  { h: "البيانات اللي نجمعها", p: [[
    "التواصل: ما ترسله لنا بنفسك عبر الواتساب أو البريد أو حجز المكالمة أو طلب عرض السعر، مثل اسمك ورقمك وتفاصيل طلبك.",
    "المتجر: بريدك الإلكترونيّ، والرقم الضريبيّ إن أدخلته لإصدار الفاتورة، وسجلّ مشترياتك. الدفع يتمّ عبر بوّابة تلر (Telr)، ولا نستلم ولا نخزّن بيانات بطاقتك.",
    "«حسابي»: نرسل رمز دخول لبريدك، وتنحفظ جلستك في متصفّحك (localStorage) لين تسجّل خروج.",
    "نسخ العرض التجريبيّة: ما تكتبه فيها يبقى في متصفّحك فقط ولا يُرسل لأيّ خادم.",
  ], "لا نستخدم أدوات تتبّع إعلانيّة ولا تحليلات من طرف ثالث في هذا الموقع. بعض الصفحات تعرض محتوى من يوتيوب أو Cal.com، ولهذه الخدمات سياساتها الخاصّة عند استخدامها."] },
  { h: "أستوديو النشر وربط تيك توك", p: [
    "«أستوديو النشر» (واسمه في تيك توك: Ibrahim Saud Studio) أداة سطح مكتب تعمل على جهاز إبراهيم سعود وحده، ليرفع مقاطعه إلى حساباته هو في تيك توك. لا تُقدَّم للعامّة ولا تربط حسابات أشخاص آخرين.",
    "عند ربط حساب تيك توك يستلم الأستوديو من تيك توك فقط:",
    [
      "معرّف الحساب (open_id) والاسم المعروض والصورة الشخصيّة (صلاحيّة user.info.basic)، ليعرض أيّ حساب مربوط.",
      "صلاحيّة رفع المقاطع كمسودّة (video.upload) ونشرها (video.publish)، وتُستخدم فقط للمقطع اللي يختاره صاحب الحساب ويضغط نشره.",
    ],
    "رموز الدخول (tokens) تُحفظ على الجهاز نفسه في ملفّ لا يقرؤه غير صاحب الجهاز، ولا تُرسل لأيّ خادم غير خوادم تيك توك، ولا تُباع ولا تُشارك. الأستوديو لا يقرأ المتابعين ولا الرسائل ولا مقاطع الآخرين.",
    "لإلغاء الربط: اضغط «فكّ الربط» في الأستوديو فيُحذف الرمز من الجهاز، أو من تطبيق تيك توك: الإعدادات والخصوصيّة ← الأمان ← التطبيقات والمواقع المرتبطة.",
  ] },
  { h: "كيف نستخدم بياناتك", p: [[
    "تنفيذ طلبك، وإصدار الفاتورة، وإيصال مشترياتك، والردّ عليك.",
    "لا نبيع بياناتك، ولا نستخدمها للإعلانات.",
    "نشاركها فقط مع مزوّدي الخدمة اللازمين لتشغيل الموقع (مثل تلر للدفع، وSupabase لقاعدة البيانات، ومزوّد البريد)، أو إذا ألزمنا النظام بذلك.",
  ]] },
  { h: "الاحتفاظ والحذف", p: ["نحتفظ بالبيانات ما دامت لازمة لخدمتك، والفواتير المدّة اللي يفرضها النظام. تقدر تطلب الاطّلاع على بياناتك أو تصحيحها أو حذفها بمراسلتنا على " + mail + "، وفق نظام حماية البيانات الشخصيّة في المملكة."] },
  { h: "التحديثات", p: ["إذا تغيّرت هذه السياسة نحدّث تاريخها أعلى الصفحة."] },
];

const en: LegalSection[] = [
  { h: "Who we are", p: [`This is the website of Ibrahim Saud (ibrahimsaud.com), Riyadh, Saudi Arabia. Questions about your data: ${mail}.`] },
  { h: "What we collect", p: [[
    "Contact: whatever you send us yourself via WhatsApp, email, call booking or a quote request.",
    "Shop: your email, an optional VAT number for the invoice, and your purchase history. Payments are processed by Telr; we never receive or store card details.",
    "My account: a one-time login code is emailed to you; the session is kept in your browser (localStorage).",
    "Demo apps: anything you type stays in your browser and is never sent to a server.",
  ], "We use no advertising trackers or third-party analytics. Some pages embed YouTube or Cal.com, which have their own policies."] },
  { h: "Publishing Studio and TikTok", p: [
    "Publishing Studio (TikTok app name: Ibrahim Saud Studio) is a desktop tool that runs only on Ibrahim Saud's own computer to upload his own videos to his own TikTok accounts. It is not offered to the public.",
    "When a TikTok account is connected, the Studio receives only:",
    [
      "The account's open_id, display name and avatar (user.info.basic), to show which account is connected.",
      "Permission to upload videos as drafts (video.upload) and to post them (video.publish), used only for the video the account owner selects and chooses to post.",
    ],
    "Access tokens are stored locally on that computer in a file readable only by its owner. They are sent to no server other than TikTok's, and are never sold or shared. The Studio does not read followers, messages or other users' content.",
    "To disconnect: click “Disconnect” in the Studio (the token is deleted from the computer), or in TikTok go to Settings and privacy → Security → Apps and services.",
  ] },
  { h: "How we use data", p: [["To fulfil your request, issue invoices, deliver purchases and reply to you.", "We do not sell your data or use it for advertising.", "We share it only with service providers needed to run the site (e.g. Telr for payments, Supabase for the database, our email provider), or when required by law."]] },
  { h: "Retention and deletion", p: [`We keep data only as long as needed to serve you, and invoices for the legally required period. To access, correct or delete your data, email ${mail}, in line with Saudi Arabia's Personal Data Protection Law.`] },
  { h: "Changes", p: ["If this policy changes, the date at the top is updated."] },
];

export default function Privacy() {
  return <LegalPage title="سياسة الخصوصيّة" updated={UPDATED} ar={ar} enTitle="Privacy Policy" en={en} />;
}
