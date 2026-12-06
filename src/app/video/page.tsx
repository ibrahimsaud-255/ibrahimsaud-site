import type { Metadata } from "next";
import { share, SITE_URL } from "@/lib/share";
import "@/components/v2/v2.css";
import ProductPage from "@/components/v2/ProductPage";
import { products } from "@/lib/v2";
import { site } from "@/lib/site";

const p = products.video;

// العنوان هنا يغلب p.meta.title في v2.ts: يضيف المكان (العريجاء، غرب الرياض) لبحث «استوديو في العريجاء/غرب الرياض».
// الوصف يبقى من v2.ts.
const meta = { ...p.meta, title: "الاستوديو — تصوير بودكاست وأفلام تعريفيّة في الرياض (العريجاء، غرب الرياض) | إبراهيم سعود" };
export const metadata: Metadata = { ...meta, ...share(meta, "/video/", "video"), alternates: { canonical: "https://ibrahimsaud.com/video/" } };

// الاستوديو كمكان (بحث محلّيّ): المدينة والحيّ ومناطق الخدمة ورقم التواصل — بلا عنوان شارع ولا إحداثيّات عمداً
// (الموقع الدقيق يُرسل بالواتساب عند الحجز). يكمّل Service اللي يطلعه ServiceSchema في ProductPage.
const PLACES = ["العريجاء", "طويق", "ظهرة لبن", "نمار", "الشفا"];
const studioLd = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  "@id": `${SITE_URL}/video/#studio`,
  name: "استوديو إبراهيم سعود",
  alternateName: ["استديو إبراهيم سعود", "استوديو العريجاء — إبراهيم سعود"],
  description: "استوديو تسجيل صوت وتصوير فيديو في العريجاء غرب الرياض: بودكاست مصوّر، وتسجيل تلاوات، وتعليق صوتيّ، ومقاطع قصيرة وإعلانات.",
  url: `${SITE_URL}/video/`,
  image: ["/studio/tour/stage.jpg", "/studio/studio-1.jpg", "/studio/studio-2.jpg", "/studio/studio-5.jpg"].map((s) => `${SITE_URL}${s}`),
  telephone: `+${site.whatsapp}`,
  address: { "@type": "PostalAddress", addressLocality: "الرياض", addressRegion: "منطقة الرياض", addressCountry: "SA" },
  areaServed: [...PLACES.map((name) => ({ "@type": "Place", name: `${name}، الرياض` })), { "@type": "Place", name: "غرب الرياض" }, { "@type": "City", name: "الرياض" }],
  founder: { "@id": `${SITE_URL}/#ibrahim` },
  knowsAbout: ["تصوير بودكاست", "تسجيل صوت", "تسجيل تلاوات", "تعليق صوتي", "تصوير فيديو"],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(studioLd) }} />
      <ProductPage p={p} />
    </>
  );
}
