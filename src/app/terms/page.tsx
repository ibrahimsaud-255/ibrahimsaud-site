import type { Metadata } from "next";
import LegalPage, { type LegalSection } from "@/components/v2/LegalPage";
import { site } from "@/lib/site";

// شروط الاستخدام (١٦ ديسمبر ٢٠٢٦): الموقع والخدمات والمتجر و«أستوديو النشر». تيك توك يطلب رابطها في إعداد التطبيق.
export const metadata: Metadata = {
  title: "شروط الاستخدام | إبراهيم سعود",
  description: "شروط استخدام موقع إبراهيم سعود وخدماته ومتجره وأستوديو النشر.",
  alternates: { canonical: "https://ibrahimsaud.com/terms/" },
};

const mail = site.email;

const ar: LegalSection[] = [
  { h: "القبول", p: ["باستخدامك موقع ibrahimsaud.com أو خدماته فأنت توافق على هذه الشروط. إن لم توافق عليها فلا تستخدم الموقع."] },
  { h: "الخدمات", p: ["الخدمات (المحتوى، والأنظمة، والاستوديو، والذكاء الاصطناعي وغيرها) تبدأ بعرض سعر مكتوب. يُدفع نصف المبلغ عند البداية والنصف الثاني عند التسليم، بفاتورة رسميّة. تفاصيل كلّ مشروع ومدّته في عرض سعره، وهي المرجع عند أيّ اختلاف."] },
  { h: "المتجر", p: [[
    "المنتجات الرقميّة تُرخَّص لك أو لجهتك للاستخدام، ولا يجوز إعادة بيعها أو نشرها أو مشاركة ملفّاتها.",
    "الأسعار بالريال السعوديّ أو بالعملة الظاهرة في صفحة المنتج، والدفع عبر بوّابة تلر.",
    "تحمّل آخر إصدار من مشترياتك من صفحة «حسابي». لأيّ مشكلة في الشراء أو التحميل راسلنا على " + mail + ".",
  ]] },
  { h: "أستوديو النشر", p: ["«أستوديو النشر» (Ibrahim Saud Studio في تيك توك) أداة شخصيّة يستخدمها إبراهيم سعود لنشر محتواه على حساباته. النشر عبرها يخضع لشروط خدمة تيك توك وإرشادات مجتمعه، وصاحب الحساب مسؤول عن المحتوى المنشور ولا يُربط بها حساب إلّا بإذن صاحبه."] },
  { h: "الملكيّة الفكريّة", p: ["نصوص الموقع وتصاميمه وصوره ومقاطعه ملك لإبراهيم سعود ما لم يُذكر غير ذلك. أعمال العملاء تبقى ملكهم، والكود والأنظمة المبنيّة لجهة تُسلَّم على حسابها وهي ملكها."] },
  { h: "حدود المسؤوليّة", p: ["نقدّم الموقع ونسخ العرض كما هي. لا نتحمّل الأضرار غير المباشرة الناتجة عن استخدامها، ومسؤوليّتنا في أيّ خدمة مدفوعة لا تتجاوز المبلغ المدفوع لها."] },
  { h: "النظام المطبَّق", p: ["تخضع هذه الشروط لأنظمة المملكة العربيّة السعوديّة. وقد نحدّثها، ونغيّر تاريخها أعلى الصفحة عند ذلك."] },
];

const en: LegalSection[] = [
  { h: "Acceptance", p: ["By using ibrahimsaud.com or its services you agree to these terms. If you do not agree, do not use the site."] },
  { h: "Services", p: ["Services start with a written quote. Half is paid at the start and half on delivery, with an official invoice. Each project's quote defines its scope and timeline and prevails in case of conflict."] },
  { h: "Shop", p: [["Digital products are licensed to you or your organisation for use; reselling, publishing or sharing the files is not allowed.", "Prices are in Saudi riyals or the currency shown on the product page; payments are processed by Telr.", `Download the latest version of your purchases from “My account”. For any purchase or download issue, email ${mail}.`]] },
  { h: "Publishing Studio", p: ["Publishing Studio (Ibrahim Saud Studio on TikTok) is a personal tool used by Ibrahim Saud to publish his own content to his own accounts. Posting through it is subject to TikTok's Terms of Service and Community Guidelines; the account owner is responsible for the content, and no account is connected without its owner's permission."] },
  { h: "Intellectual property", p: ["Site text, designs, images and videos belong to Ibrahim Saud unless stated otherwise. Client work belongs to the client; code and systems built for an organisation are delivered on its own accounts and are its property."] },
  { h: "Liability", p: ["The site and demo apps are provided as is. We are not liable for indirect damages, and our liability for any paid service is limited to the amount paid for it."] },
  { h: "Governing law", p: ["These terms are governed by the laws of the Kingdom of Saudi Arabia. We may update them and will change the date at the top when we do."] },
];

export default function Terms() {
  return <LegalPage title="شروط الاستخدام" updated="١٦ ديسمبر ٢٠٢٦" ar={ar} enTitle="Terms of Service" en={en} />;
}
