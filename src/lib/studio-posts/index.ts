// مقالات قسم «الاستوديو: التسجيل والتصوير في غرب الرياض» — مكتوبة في الكود مثل lessons-posts
// (تُنشر مع الموقع، وخارج blogVersion عمداً). هدفها البحث المحلّيّ: من يبحث عن استوديو تسجيل
// أو تصوير في العريجاء وطويق وغرب الرياض يجد استوديو إبراهيم.
// قواعد المحتوى: لا عنوان شارع ولا دبّوس خريطة (الموقع يُرسل بالواتساب عند الحجز)، ولا أسعار بالأرقام
// (أسعار الباقات في /video/ وحدها، وغيرها بالواتساب)، ولا تقييمات أو أرقام عملاء مخترعة.
// مقال جديد = ملفّ هنا + سطر في LIST. «الأسئلة الشائعة» في آخره تتحوّل لـFAQPage تلقائيّاً.
import type { Post } from "@/lib/blog";
import { SITE_URL } from "@/lib/share";
import pillar from "./studio-al-uraija-west-riyadh";
import quran from "./quran-recitation-recording-studio-riyadh";
import podcast from "./podcast-video-studio-west-riyadh";
import faq from "./recording-studio-riyadh-faq";

export type StudioPost = { slug: string; title: string; excerpt: string; cover: string; body: string };

// الترتيب = ترتيب الظهور (الأحدث أوّلاً)؛ الدليل الأساسيّ أوّلها.
const LIST: StudioPost[] = [pillar, quran, podcast, faq];

const BASE = Date.parse("2026-12-06T09:00:00Z");
const words = (html: string) => html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;

export const STUDIO_SLUGS = LIST.map((p) => p.slug);

export const STUDIO_POSTS: Post[] = LIST.map((p, i) => ({
  id: `studio-${p.slug}`,
  slug: p.slug,
  title: p.title,
  excerpt: p.excerpt,
  body_html: p.body,
  cover_url: `${SITE_URL}${p.cover}`,
  greg_date: "",
  hijri_date: "",
  reading_min: Math.max(1, Math.round(words(p.body) / 200)),
  published_at: new Date(BASE - i * 60_000).toISOString(),
}));
