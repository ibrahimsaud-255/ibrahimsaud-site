import type { Metadata } from "next";
import "@/components/v2/v2.css";
import "./contact.css";
import Shell from "@/components/v2/Shell";
import Nav from "@/components/v2/Nav";
import Footer from "@/components/v2/Footer";
import { SocialIcon } from "@/components/SocialIcons";
import { site } from "@/lib/site";
import { waHref } from "@/lib/v2";

// صفحة «تواصل معي» (١٧ ديسمبر ٢٠٢٦): الرابط الأساسيّ في بايو تيك توك وغيره.
// الهدف: من يفتحها من الجوال يوصل لإبراهيم بضغطة — واتساب، اتصال، بريد، أو حساباته.
// الحسابات من site.social (نفس «الحسابات» في إعدادات النظام).
export const metadata: Metadata = {
  title: "تواصل معي | إبراهيم سعود",
  description: "واتساب، اتصال، بريد، وكلّ حسابات إبراهيم سعود في مكان واحد — مواقع وأنظمة وتطبيقات وصناعة محتوى.",
  alternates: { canonical: "https://ibrahimsaud.com/contact/" },
  openGraph: { title: "تواصل مع إبراهيم سعود", description: "واتساب، اتصال، بريد، وكلّ حساباتي في مكان واحد.", url: "https://ibrahimsaud.com/contact/", images: ["/v2/contact/ibrahim.jpg"] },
};

const phone = `+${site.whatsapp}`;
const phoneShown = "0" + site.whatsapp.slice(3).replace(/(\d{2})(\d{3})(\d{4})/, "$1 $2 $3");
const handle = (url: string) => decodeURIComponent(url.replace(/\/$/, "").split("/").pop() || "").replace(/^@/, "");

type Net = "tiktok" | "snapchat" | "instagram" | "x" | "youtube" | "linkedin";
const socials: { name: Net; label: string; href: string; at: string; note?: string }[] = [
  { name: "tiktok", label: "تيك توك", href: site.social.tiktok, at: "@" + handle(site.social.tiktok), note: "هنا أعرض شغلي" },
  { name: "snapchat", label: "سناب شات", href: site.social.snapchat, at: handle(site.social.snapchat) },
  { name: "instagram", label: "إنستقرام", href: site.social.instagram, at: "@" + handle(site.social.instagram) },
  { name: "x", label: "إكس", href: site.social.x, at: "@" + handle(site.social.x) },
  { name: "youtube", label: "يوتيوب", href: site.social.youtube, at: "إبراهيم سعود" },
  { name: "linkedin", label: "لينكدإن", href: site.social.linkedin, at: "إبراهيم سعود" },
].filter((s) => s.href) as { name: Net; label: string; href: string; at: string; note?: string }[];

// «كيف أقدر أخدمك؟» — كلّ زرّ يفتح واتساب برسالة جاهزة، فيوفّر على الزائر يكتب من الصفر.
const intents = [
  { t: "موقع أو نظام أو تطبيق", d: "لجهتك أو جمعيّتك أو شركتك", msg: "السلام عليكم، شفتك في تيك توك وأبي موقع/نظام لـ" },
  { t: "برنامج بث الدروس العلمية", d: "سؤال قبل الشراء أو بعده", msg: "السلام عليكم، عندي سؤال عن برنامج بث الدروس العلمية" },
  { t: "صناعة محتوى وإعلانات", d: "فيديو، بودكاست، إعلان", msg: "السلام عليكم، أبي أسوي محتوى/إعلان عن" },
];

const ld = {
  "@context": "https://schema.org",
  "@type": "ContactPage",
  url: "https://ibrahimsaud.com/contact/",
  mainEntity: {
    "@type": "Person",
    name: "إبراهيم سعود",
    jobTitle: site.tagline,
    url: "https://ibrahimsaud.com/",
    image: "https://ibrahimsaud.com/v2/contact/ibrahim.jpg",
    telephone: phone,
    email: site.email,
    sameAs: socials.map((s) => s.href),
  },
};

const Ico = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
const PHONE = "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z";
const MAIL = "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm18 2-10 7L2 6";
const SAVE = "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm10-3v6m3-3h-6";
const ARROW = "M15 18l-6-6 6-6";

export default function ContactPage() {
  return (
    <Shell>
      <Nav />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <main className="v2-contact" dir="rtl">
        <div className="v2-wrap">
          <header className="ct-head">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="ct-photo" src="/v2/contact/ibrahim.jpg" alt="إبراهيم سعود" width={640} height={640} />
            <h1>تواصل معي</h1>
            <p className="ct-name">إبراهيم سعود</p>
            <p className="ct-sub">{site.tagline} · أبني مواقع وأنظمة وتطبيقات</p>
          </header>

          <section className="ct-main" aria-label="تواصل مباشر">
            <a className="ct-btn wa" href={waHref("السلام عليكم، شفتك في تيك توك")} target="_blank" rel="noopener">
              <SocialIcon name="whatsapp" />
              <span><b>واتساب</b><small>أسرع طريقة توصل لي</small></span>
            </a>
            <div className="ct-row">
              <a className="ct-btn" href={`tel:${phone}`}>
                <Ico d={PHONE} />
                <span><b>اتصال</b><small dir="ltr">{phoneShown}</small></span>
              </a>
              <a className="ct-btn" href={`mailto:${site.email}`}>
                <Ico d={MAIL} />
                <span><b>البريد</b><small dir="ltr">{site.email}</small></span>
              </a>
            </div>
            <a className="ct-save" href="/ibrahim-saud.vcf" download="إبراهيم سعود.vcf">
              <Ico d={SAVE} /> احفظ رقمي في جهات الاتصال
            </a>
          </section>

          <section className="ct-sec" aria-labelledby="ct-social">
            <h2 id="ct-social">حساباتي</h2>
            <ul className="ct-list">
              {socials.map((s) => (
                <li key={s.name}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className={s.name}>
                    <span className="ic"><SocialIcon name={s.name} /></span>
                    <span className="tx"><b>{s.label}</b><small dir="auto">{s.at}</small></span>
                    {s.note && <em>{s.note}</em>}
                    <Ico d={ARROW} />
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <section className="ct-sec" aria-labelledby="ct-why">
            <h2 id="ct-why">كيف أقدر أخدمك؟</h2>
            <p className="ct-hint">اختر الخدمة، ويفتح لك واتساب برسالة جاهزة.</p>
            <ul className="ct-list">
              {intents.map((x) => (
                <li key={x.t}>
                  <a href={waHref(x.msg)} target="_blank" rel="noopener">
                    <span className="tx"><b>{x.t}</b><small>{x.d}</small></span>
                    <Ico d={ARROW} />
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <p className="ct-foot">الرياض، السعوديّة · أوّل مكالمة تعارف مجّانيّة</p>
        </div>
      </main>
      <Footer />
    </Shell>
  );
}
