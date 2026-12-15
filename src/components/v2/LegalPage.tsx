// صفحة نصّ قانونيّ (الخصوصيّة والشروط): عربيّ أوّلاً، ثمّ نسخة إنجليزيّة لمراجعي المنصّات (تيك توك وغيرها).
import "@/components/v2/v2.css";
import "./legal.css";
import Shell from "@/components/v2/Shell";
import Nav from "@/components/v2/Nav";
import Footer from "@/components/v2/Footer";

export type LegalSection = { h: string; p: (string | string[])[] };

function Sections({ items }: { items: LegalSection[] }) {
  return (
    <>
      {items.map((s) => (
        <section key={s.h}>
          <h2>{s.h}</h2>
          {s.p.map((x, i) => (Array.isArray(x) ? <ul key={i}>{x.map((li) => <li key={li}>{li}</li>)}</ul> : <p key={i}>{x}</p>))}
        </section>
      ))}
    </>
  );
}

export default function LegalPage({ title, updated, ar, enTitle, en }: { title: string; updated: string; ar: LegalSection[]; enTitle: string; en: LegalSection[] }) {
  return (
    <Shell>
      <Nav />
      <main className="v2-legal">
        <div className="v2-wrap">
          <article dir="rtl" lang="ar">
            <h1>{title}</h1>
            <p className="upd">آخر تحديث: {updated}</p>
            <Sections items={ar} />
          </article>
          <article dir="ltr" lang="en" className="en">
            <h1>{enTitle}</h1>
            <p className="upd">Last updated: December 16, 2026</p>
            <Sections items={en} />
          </article>
        </div>
      </main>
      <Footer />
    </Shell>
  );
}
