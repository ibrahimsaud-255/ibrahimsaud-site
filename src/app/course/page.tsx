import type { Metadata } from "next";
import "@/components/v2/v2.css";
import "@/components/v2/shop.css";
import "./course.css";
import Shell from "@/components/v2/Shell";
import Footer from "@/components/v2/Footer";
import StickyCta from "@/components/v2/StickyCta";
import { course as c, courseWa, proof, story, forWho, outcomes, modules, journey, videos, stack, guarantee, instructor, faqs } from "@/lib/course";

// صفحة بيع الدورة: مخفيّة أثناء العمل (noindex، بلا روابط من الموقع، وليست في sitemap.ts).
// البنية مقتبسة من صفحات بيع الدورات: وعد، ثمّ دليل، ثمّ قصّة، ثمّ منهج، ثمّ كلّ ما تستلمه بقيمه، ثمّ ضمان، ثمّ أسئلة، ثمّ زرّ يتكرّر.
// البيانات كلّها في src/lib/course.ts.
export const metadata: Metadata = {
  title: `${c.name} | إبراهيم سعود`,
  description: c.sub,
  robots: { index: false, follow: false, nocache: true },
};

const ar = (n: number) => n.toLocaleString("ar-SA");
const lessonsCount = modules.reduce((s, m) => s + m.lessons.length, 0);
const tripsCount = modules.filter((m) => m.trip).length;
const minutes = modules.reduce((s, m) => s + m.lessons.reduce((x, l) => x + l[1], 0) + (m.trip?.[1] ?? 0), 0);
const totalValue = stack.reduce((s, i) => s + i.v, 0);
const off = Math.round((1 - c.offer.price / c.offer.regular) * 100);
const wa = courseWa();

function Cta({ sm }: { sm?: boolean }) {
  return (
    <div className={`cr-cta ${sm ? "sm" : ""}`}>
      <a className="v2-btn v2-btn-primary" href={wa} target="_blank" rel="noopener">{c.cta}</a>
      <span>{c.guaranteeLine}</span>
    </div>
  );
}

function Price({ big }: { big?: boolean }) {
  return (
    <div className={`cr-price ${big ? "big" : ""}`}>
      <s>{ar(c.offer.regular)} ر.س</s>
      <b>{ar(c.offer.price)} <small>ر.س</small></b>
      <em>وفّر {ar(off)}٪</em>
    </div>
  );
}

const CHECK = <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6 12-12-1.4-1.4z" fill="currentColor" /></svg>;
const CROSS = <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L12 13.4l-6.3 6.3-1.4-1.4L10.6 12 4.3 5.7l1.4-1.4L12 10.6l6.3-6.3z" fill="currentColor" /></svg>;
const GIFT = <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 7h-2.2A3 3 0 0 0 12 3.8 3 3 0 0 0 6.2 7H4a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1Zm-5-2a1 1 0 1 1 0 2h-2a2 2 0 0 1 2-2Zm-6 0a2 2 0 0 1 2 2H9a1 1 0 1 1 0-2Zm2 15H6v-8h5Zm0-10H5V9h6Zm7 10h-5v-8h5Zm1-10h-6V9h6Z" fill="currentColor" /></svg>;

export default function CoursePage() {
  return (
    <Shell>
      {c.draft && <div className="cr-draft">نسخة عمل داخليّة: الصفحة غير منشورة، والاسم والأسعار مبدئيّة</div>}
      <main id="top" className="cr">
        {/* ===== الواجهة ===== */}
        <section className="cr-hero">
          <div className="v2-wrap">
            <p className="cr-kicker">{c.kicker}</p>
            <h1>{c.headline}</h1>
            <p className="cr-sub">{c.sub}</p>
            <div className="cr-video" data-rise>
              <video src={videos.intro.src} poster={videos.intro.poster} controls playsInline preload="metadata" />
            </div>
            <Cta />
          </div>
        </section>

        {/* ===== العرض ===== */}
        <section className="cr-offer">
          <div className="v2-wrap">
            <p><b>{c.offer.label}</b> لأوّل {ar(c.offer.forFirst)} مشترك{c.offer.seatsTaken != null && <> · بقي {ar(c.offer.forFirst - c.offer.seatsTaken)} مقعداً</>}</p>
            <Price />
          </div>
        </section>

        {/* ===== الدليل ===== */}
        <section className="v2-sec cr-proof">
          <div className="v2-wrap">
            <p className="v2-eyebrow" data-rise>مو وعود</p>
            <h2 className="v2-title" data-rise>بنيتها بنفسي، بنفس الطريقة اللي بتتعلّمها.</h2>
            <div className="cr-proof-grid">
              {proof.map((p) => (
                <article key={p.name} className={p.wide ? "wide" : "tall"} data-rise>
                  <div className="shot">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.img} alt={p.name} loading="lazy" />
                  </div>
                  <div className="txt">
                    <h3>{p.href ? <a href={p.href} target={p.href.startsWith("http") ? "_blank" : undefined} rel="noopener">{p.name}</a> : p.name}</h3>
                    <p>{p.text}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ===== النظام الداخليّ ===== */}
        <section className="v2-sec dark cr-sys">
          <div className="v2-wrap">
            <p className="cr-gift-tag" data-rise>{GIFT} هديّة مع الدورة</p>
            <h2 data-rise>نظامك الداخليّ.<br />بدون اشتراك شهريّ.</h2>
            <p className="lead" data-rise>النظام اللي أدير فيه شغلي كلّ يوم: العملاء، وعروض الأسعار، والفواتير العاديّة والضريبيّة، والمحاسبة، والتقويم. تستلم نسختك، وتطوّره بـClaude على مقاسك.</p>
            <div className="cr-devices" data-rise>
              <div className="laptop">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/course/sys-desk.jpg" alt="النظام الداخليّ على الكمبيوتر" loading="lazy" />
              </div>
              <div className="phone">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/course/sys-phone.jpg" alt="النظام الداخليّ على الجوال" loading="lazy" />
              </div>
            </div>
            <ul className="cr-sys-list" data-rise>
              <li>{CHECK}يشتغل على الكمبيوتر والجوال</li>
              <li>{CHECK}بياناتك على حسابك أنت</li>
              <li>{CHECK}فاتورة ضريبيّة برمز QR بضغطة</li>
              <li>{CHECK}تضيف له وحدة جديدة بطلب لـClaude</li>
            </ul>
          </div>
        </section>

        {/* ===== القصّة ===== */}
        <section className="v2-sec cr-story">
          <div className="v2-wrap">
            <p className="v2-eyebrow" data-rise>قصّتي</p>
            <h2 className="v2-title" data-rise>أنا مو مبرمج. وبنيت.</h2>
            <ol>
              {story.map((s) => (
                <li key={s.when} data-rise><span>{s.when}</span><p>{s.text}</p></li>
              ))}
            </ol>
            <Cta sm />
          </div>
        </section>

        {/* ===== ماذا ستقدر تسوّي ===== */}
        <section className="v2-sec alt cr-out">
          <div className="v2-wrap">
            <h2 className="v2-title" data-rise>آخر الدورة، بتقدر:</h2>
            <div className="cr-out-grid">
              {outcomes.map((o, i) => (
                <div key={o.t} data-rise><span>{ar(i + 1)}</span><h3>{o.t}</h3><p>{o.d}</p></div>
              ))}
            </div>
          </div>
        </section>

        {/* ===== الرحلة: استوديو المعلم ===== */}
        <section className="v2-sec dark cr-trip">
          <div className="v2-wrap">
            <p className="cr-gift-tag" data-rise>رحلة «{journey.name}»</p>
            <h2 data-rise>{journey.title}</h2>
            <p className="lead" data-rise>{journey.text}</p>
            <ol className="cr-trip-steps" data-rise>
              {journey.steps.map((t, i) => <li key={t}><span>ر{ar(i + 1)}</span>{t}</li>)}
            </ol>
          </div>
        </section>

        {/* ===== عيّنة: الدرس الأوّل كاملاً ===== */}
        <section className="v2-sec cr-sample">
          <div className="v2-wrap">
            <p className="v2-eyebrow" data-rise>شوف بنفسك</p>
            <h2 className="v2-title" data-rise>الدرس الأوّل كاملاً، مجّاناً.</h2>
            <p className="cr-cur-meta" data-rise>{videos.sample.title} · {videos.sample.min} د</p>
            <div className="cr-video" data-rise>
              <video src={videos.sample.src} poster={videos.sample.poster} controls playsInline preload="none" />
            </div>
          </div>
        </section>

        {/* ===== المنهج ===== */}
        <section className="v2-sec cr-cur" id="curriculum">
          <div className="v2-wrap">
            <p className="v2-eyebrow" data-rise>محتوى الدورة</p>
            <h2 className="v2-title" data-rise>{ar(lessonsCount)} درساً، و{ar(tripsCount)} حلقات بناء حقيقيّ.</h2>
            <p className="cr-cur-meta" data-rise>قرابة {ar(Math.round(minutes / 60))} ساعات · مسجّلة · ودروس مجّانيّة تشوفها قبل ما تشتري</p>
            <div className="cr-mods">
              {modules.map((m, i) => (
                <details key={m.n} open={i === 1} className={m.gift ? "gift" : undefined} data-rise>
                  <summary>
                    <span className="n">{m.gift ? GIFT : m.n}</span>
                    <span className="t">{m.title}<small>تطلع منها بـ: {m.out}</small></span>
                    <span className="c">{ar(m.lessons.length)} دروس · {ar(m.lessons.reduce((x, l) => x + l[1], 0) + (m.trip?.[1] ?? 0))} د</span>
                  </summary>
                  <ol>
                    {m.lessons.map(([t, d, free]) => (
                      <li key={t}><span>{t}{free && <em>مجّانيّ</em>}</span><span className="d">{ar(d)} د</span></li>
                    ))}
                  </ol>
                  {m.trip && <p className="trip"><span>رحلة</span>{journey.name}: {m.trip[0]}<span className="d">{ar(m.trip[1])} د</span></p>}
                  {m.trip?.[2] && (
                    <ol className="trip-parts">
                      {m.trip[2].map(([t, d]) => (
                        <li key={t}><span>{t}</span><span className="d">{ar(d)} د</span></li>
                      ))}
                    </ol>
                  )}
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ===== كلّ اللي تستلمه ===== */}
        <section className="v2-sec alt cr-stack" id="buy">
          <div className="v2-wrap">
            <h2 className="v2-title" data-rise>كلّ اللي تستلمه.</h2>
            <div className="cr-bundle" data-rise aria-hidden="true">
              <div className="paper p1"><b>ورقة المشروع</b><i /><i /><i /></div>
              <div className="paper p2"><b>قائمة D-U-N-S</b><i /><i /><i /></div>
              <div className="laptop">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/course/sys-desk.jpg" alt="" loading="lazy" />
              </div>
              <div className="phone">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/course/sys-phone.jpg" alt="" loading="lazy" />
              </div>
              <div className="paper p3"><b>CLAUDE.md</b><i /><i /><i /></div>
            </div>
            <ul className="cr-items">
              {stack.map((s) => (
                <li key={s.t} data-rise>
                  <div>
                    <h3>{s.gift && <span className="g">{GIFT} هديّة</span>}{s.t}</h3>
                    <p>{s.d}</p>
                  </div>
                  <span className="v">قيمتها <s>{ar(s.v)} ر.س</s></span>
                </li>
              ))}
            </ul>
            <div className="cr-total" data-rise>
              <p className="sum">القيمة الكاملة: <s>{ar(totalValue)} ر.س</s></p>
              <p className="lbl">{c.offer.label} لأوّل {ar(c.offer.forFirst)} مشترك</p>
              <Price big />
              <Cta />
            </div>
          </div>
        </section>

        {/* ===== لمين ===== */}
        <section className="v2-sec cr-who">
          <div className="v2-wrap">
            <h2 className="v2-title" data-rise>لمين الدورة؟</h2>
            <div className="cr-who-grid">
              <div className="yes" data-rise>
                <h3>تناسبك إذا</h3>
                <ul>{forWho.yes.map((x) => <li key={x}>{CHECK}{x}</li>)}</ul>
              </div>
              <div className="no" data-rise>
                <h3>ما تناسبك إذا</h3>
                <ul>{forWho.no.map((x) => <li key={x}>{CROSS}{x}</li>)}</ul>
              </div>
            </div>
          </div>
        </section>

        {/* ===== الضمان ===== */}
        <section className="v2-sec alt cr-guar">
          <div className="v2-wrap" data-rise>
            <div className="seal"><b>{ar(14)}</b><span>يوماً</span></div>
            <h2>{guarantee.title}</h2>
            <p>{guarantee.text}</p>
          </div>
        </section>

        {/* ===== المدرّب ===== */}
        <section className="v2-sec cr-ins">
          <div className="v2-wrap">
            <div className="cr-ins-in" data-rise>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/ibrahim-portrait.jpg" alt={instructor.name} loading="lazy" />
              <div>
                <p className="v2-eyebrow">المدرّب</p>
                <h2>{instructor.name}</h2>
                <p className="role">{instructor.role}</p>
                <ul>{instructor.points.map((p) => <li key={p}>{CHECK}{p}</li>)}</ul>
              </div>
            </div>
          </div>
        </section>

        {/* ===== الأسئلة ===== */}
        <section className="v2-sec alt cr-faq">
          <div className="v2-wrap">
            <h2 className="v2-title" data-rise>أسئلة شائعة.</h2>
            <div className="cr-faq-list">
              {faqs.map((f) => (
                <details key={f.q} data-rise><summary>{f.q}</summary><p>{f.a}</p></details>
              ))}
            </div>
          </div>
        </section>

        {/* ===== الختام ===== */}
        <section className="v2-sec cr-end">
          <div className="v2-wrap" data-rise>
            <h2>عندك فكرة؟<br />ابدأ تبنيها اليوم.</h2>
            <Price big />
            <Cta />
          </div>
        </section>
      </main>
      <Footer />
      <StickyCta price={`${ar(c.offer.price)} ر.س`} cta={c.cta} href={wa} />
    </Shell>
  );
}
