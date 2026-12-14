"use client";

// منصّة الدورة (/course/learn/): الدروس + أسئلة توقف الفيديو + «طبّقها الحين» + الملفّات والروابط.
// الدخول برمز البريد (نفس جلسة «حسابي»: localStorage is-account)، والمحتوى كلّه من الدالّة «course»
// — الصفحة الثابتة نفسها ما فيها برومت ولا سؤال ولا رقم فيديو.
// الفيديو: Bunny Stream (iframe + player.js) أو mp4 (للتجربة). السؤال يوقف الفيديو، ولازم يجاوب صح عشان يكمّل،
// ولو قفز بالمؤشّر بعد سؤال ما جاوبه يرجع له.
// تجربة محلّيّة بلا خادم: localhost فقط، ?local=http://localhost:8767 (يقرأ local.json من مجلّد 05_المنصّة).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SUPA_KEY } from "@/lib/shop";

const COURSE_FN = "https://rrerwhhxrjyzmnnjsfev.supabase.co/functions/v1/course";
const KEY = "is-account";

type Quiz = { t: number; q: string; o: string[]; a: number; why?: string };
type FileItem = { id: string; name: string; d?: string; ready: boolean; url?: string };
type LinkItem = { t: string; u: string; check?: boolean };
type Task = { t: string; out?: string; steps?: string[]; prompt?: string; prompts?: { t: string; p: string }[]; phrases?: string[]; tip?: string; more?: string };
type Player = { kind: "bunny" | "mp4"; src: string };
type LessonRow = { id: string; title: string; kind: string; dur: number | null; ready: boolean; draft?: boolean; done: boolean; pos: number };
type Unit = { title: string; lessons: LessonRow[] };
type Course = { email: string; name: string; preview?: boolean; units: Unit[] };
type Lesson = {
  id: string; title: string; unit: string; kind: string; dur: number | null;
  body: { task?: Task; files?: FileItem[]; links?: LinkItem[]; quiz?: Quiz[]; say?: string };
  player: Player | null;
  progress: { done: boolean; pos: number; answers: Record<string, number> };
};
type Res<T> = { ok: boolean; data: T & { error?: string; relogin?: boolean; noAccess?: boolean } };

// ── الاتّصال (أو الملفّ المحلّيّ للتجربة)
let LOCAL: { base: string; course: Course; lessons: Record<string, Lesson> } | null = null;
async function call<T>(action: string, body: Record<string, unknown>): Promise<Res<T>> {
  if (LOCAL) return localCall<T>(action, body);
  try {
    const r = await fetch(COURSE_FN, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` },
      body: JSON.stringify({ action, ...body }),
    });
    const data = await r.json().catch(() => ({ error: "ردّ غير متوقّع" }));
    return { ok: r.ok, data };
  } catch {
    return { ok: false, data: { error: "تعذّر الاتصال — تأكّد من الإنترنت وجرّب مرّة ثانية" } as T & { error?: string } };
  }
}
function localCall<T>(action: string, body: Record<string, unknown>): Res<T> {
  type D = Res<T>["data"];
  const L = LOCAL!;
  const store = JSON.parse(localStorage.getItem("ln-local") || "{}") as Record<string, { done?: boolean; pos?: number; answers?: Record<string, number> }>;
  const id = String(body.id ?? "");
  if (action === "course") {
    const units = L.course.units.map((u) => ({ ...u, lessons: u.lessons.map((l) => ({ ...l, done: !!store[l.id]?.done, pos: store[l.id]?.pos ?? 0 })) }));
    return { ok: true, data: { ...L.course, units } as unknown as D };
  }
  if (action === "lesson") {
    const l = L.lessons[id];
    return l ? { ok: true, data: { ...l, progress: { done: !!store[id]?.done, pos: store[id]?.pos ?? 0, answers: store[id]?.answers ?? {} } } as unknown as D } : { ok: false, data: { error: "الدرس غير موجود" } as unknown as D };
  }
  if (action === "progress") {
    store[id] = { ...store[id], ...(typeof body.pos === "number" ? { pos: body.pos } : {}), ...(typeof body.done === "boolean" ? { done: body.done } : {}), ...(body.answers ? { answers: body.answers as Record<string, number> } : {}) };
    localStorage.setItem("ln-local", JSON.stringify(store));
    return { ok: true, data: {} as unknown as D };
  }
  if (action === "file") {
    const f = L.lessons[id]?.body.files?.find((x) => x.id === body.fileId);
    return f?.url ? { ok: true, data: { url: L.base + f.url } as unknown as D } : { ok: false, data: { error: "الملفّ غير جاهز بعد" } as unknown as D };
  }
  return { ok: false, data: { error: "غير متاح في التجربة" } as unknown as D };
}

const readSaved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const save = (s: string | null) => { try { if (s) localStorage.setItem(KEY, s); else localStorage.removeItem(KEY); } catch { /* تخزين مقفل */ } };
const ar = (n: number) => n.toLocaleString("ar-SA");
const mins = (s: number | null) => (s ? `${ar(Math.max(1, Math.round(s / 60)))} د` : "");
const safeHref = (u: string) => (/^https?:\/\//.test(u) ? u : "#");

// ── الواجهة الرئيسيّة
export default function LearnView() {
  const [session, setSession] = useState<string | null>(null);
  const [state, setState] = useState<"boot" | "login" | "loading" | "ready" | "noaccess" | "error">("boot");
  const [course, setCourse] = useState<Course | null>(null);
  const [cur, setCur] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async (s: string | null) => {
    setState("loading");
    const r = await call<Course>("course", { session: s });
    if (r.ok) { setCourse(r.data); setState("ready"); return; }
    if (r.data.relogin) { save(null); setSession(null); setState("login"); return; }
    if (r.data.noAccess) { setState("noaccess"); return; }
    setErr(r.data.error || "تعذّر تحميل الدورة"); setState("error");
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const local = q.get("local");
    if (local && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(local)) {
      fetch(`${local}/local.json`).then((r) => r.json()).then((d) => { LOCAL = { base: local, ...d }; load(null); })
        .catch(() => { setErr("ما قدرت أقرأ local.json"); setState("error"); });
      return;
    }
    const s = readSaved();
    if (s) { setSession(s); load(s); } else setState("login");
  }, [load]);

  // الدرس الحاليّ من الرابط (#1.1)، وإلّا أوّل درس ما خلص
  const flat = useMemo(() => course?.units.flatMap((u) => u.lessons) ?? [], [course]);
  useEffect(() => {
    if (!flat.length) return;
    const pick = () => {
      const h = decodeURIComponent(location.hash.slice(1));
      setCur(flat.some((l) => l.id === h) ? h : (flat.find((l) => l.ready && !l.done) || flat.find((l) => l.ready) || flat[0]).id);
    };
    pick();
    addEventListener("hashchange", pick);
    return () => removeEventListener("hashchange", pick);
  }, [flat]);

  const markDone = useCallback((id: string, done: boolean) => {
    setCourse((c) => c && { ...c, units: c.units.map((u) => ({ ...u, lessons: u.lessons.map((l) => (l.id === id ? { ...l, done } : l)) })) });
  }, []);

  function logout() { save(null); setSession(null); setCourse(null); setState("login"); }

  if (state === "boot" || state === "loading") return <State spin title="لحظة…" text="نجهّز دروسك" />;
  if (state === "login") return <Login onDone={(s) => { save(s); setSession(s); load(s); }} />;
  if (state === "noaccess") return <State title="هذا البريد ما عليه اشتراك في الدورة" text="لو اشتركت ببريد ثاني، اخرج وادخل به." cta={<div className="ln-row"><a className="v2-btn v2-btn-primary" href="/course/">صفحة الدورة</a><button className="v2-btn v2-btn-ghost" onClick={logout}>بريد ثاني</button></div>} />;
  if (state === "error" || !course) return <State title="تعذّر التحميل" text={err || ""} cta={<button className="v2-btn v2-btn-primary" onClick={() => load(session)}>جرّب مرّة ثانية</button>} />;

  const ready = flat.filter((l) => l.ready);
  const doneN = ready.filter((l) => l.done).length;
  const idx = flat.findIndex((l) => l.id === cur);
  const next = flat.slice(idx + 1).find((l) => l.ready);

  return (
    <div className="ln">
      <header className="ln-top">
        <a className="ln-brand" href="/course/learn/">الدورة</a>
        <div className="ln-prog" aria-label={`أنهيت ${doneN} من ${ready.length}`}>
          <span><i style={{ width: `${ready.length ? (doneN / ready.length) * 100 : 0}%` }} /></span>
          <small>{ar(doneN)} من {ar(ready.length)}</small>
        </div>
        {!LOCAL && <button className="ln-out" onClick={logout}>خروج</button>}
      </header>
      {course.preview && <p className="ln-preview">معاينة المالك: تشوف الدروس غير المنشورة كذلك.</p>}
      <div className="ln-grid">
        <Sidebar units={course.units} cur={cur} />
        <main className="ln-main">
          {cur && <LessonPane key={cur} id={cur} session={session} next={next} onDone={markDone} onRelogin={logout} />}
        </main>
      </div>
    </div>
  );
}

function Sidebar({ units, cur }: { units: Unit[]; cur: string | null }) {
  const [open, setOpen] = useState(false);
  const curRow = units.flatMap((u) => u.lessons).find((l) => l.id === cur);
  useEffect(() => setOpen(false), [cur]);
  return (
    <aside className={`ln-side ${open ? "open" : ""}`}>
      <button className="ln-side-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Ic n="list" /> <span>الدروس</span> {curRow && <small>{curRow.title}</small>} <Ic n={open ? "up" : "down"} />
      </button>
      <nav>
        {units.map((u) => (
          <section key={u.title}>
            <h3>{u.title}</h3>
            <ol>
              {u.lessons.map((l) => (
                <li key={l.id}>
                  {l.ready ? (
                    <a href={`#${l.id}`} className={`${l.id === cur ? "cur" : ""} ${l.done ? "done" : ""}`} aria-current={l.id === cur ? "page" : undefined}>
                      <span className="st">{l.done ? <Ic n="check" /> : l.kind === "trip" ? <Ic n="film" /> : <Ic n="play" />}</span>
                      <span className="tt">{l.title}{l.draft && <em>مسوّدة</em>}</span>
                      <small>{mins(l.dur)}</small>
                    </a>
                  ) : (
                    <span className="soon"><span className="st"><Ic n="clock" /></span><span className="tt">{l.title}</span><small>قريباً</small></span>
                  )}
                </li>
              ))}
            </ol>
          </section>
        ))}
      </nav>
    </aside>
  );
}

function LessonPane({ id, session, next, onDone, onRelogin }: { id: string; session: string | null; next?: LessonRow; onDone: (id: string, d: boolean) => void; onRelogin: () => void }) {
  const [l, setL] = useState<Lesson | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let live = true;
    call<Lesson>("lesson", { session, id }).then((r) => {
      if (!live) return;
      if (r.ok) { setL(r.data); setDone(r.data.progress.done); scrollTo({ top: 0, behavior: "smooth" }); return; }
      if (r.data.relogin) onRelogin(); else setErr(r.data.error || "تعذّر تحميل الدرس");
    });
    return () => { live = false; };
  }, [id, session, onRelogin]);

  const finish = useCallback((d: boolean) => {
    setDone(d); onDone(id, d);
    call("progress", { session, id, done: d });
  }, [id, session, onDone]);

  if (err) return <State title="تعذّر تحميل الدرس" text={err} />;
  if (!l) return <div className="ln-video ln-skel" />;
  const b = l.body;
  return (
    <article className="ln-lesson">
      {l.player ? (
        <Video player={l.player} quiz={b.quiz ?? []} progress={l.progress} id={id} session={session} onEnd={() => finish(true)} />
      ) : <div className="ln-video ln-soon"><Ic n="clock" /><p>هذا الدرس يتصوّر قريباً</p></div>}

      <div className="ln-head">
        <p className="ln-unit">{l.unit}</p>
        <h1>{l.title}</h1>
        <div className="ln-actions">
          <button className={`v2-btn ${done ? "v2-btn-ghost" : "v2-btn-primary"}`} onClick={() => finish(!done)}>
            {done ? <><Ic n="check" /> خلّصته</> : "خلصت الدرس"}
          </button>
          {next && <a className="v2-btn v2-btn-ghost" href={`#${next.id}`}>الدرس الجاي <Ic n="prev" /></a>}
        </div>
      </div>

      {b.task && <TaskCard task={b.task} />}
      {!!b.files?.length && (
        <section className="ln-card">
          <h2><Ic n="file" /> الملفّات</h2>
          <ul className="ln-files">{b.files.map((f) => <FileRow key={f.id} f={f} lesson={id} session={session} />)}</ul>
        </section>
      )}
      {!!b.links?.length && (
        <section className="ln-card">
          <h2><Ic n="link" /> روابط تحتاجها</h2>
          <ul className="ln-links">
            {b.links.map((k) => (
              <li key={k.u}><a href={safeHref(k.u)} target="_blank" rel="noopener noreferrer">{k.t} <Ic n="out" /></a>{k.check && <small>السعر أو الشرط يتغيّر، تأكّد منه في الموقع</small>}</li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  async function copy(key: string, text: string) {
    try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied((c) => (c === key ? null : c)), 2200); } catch { /* المتصفّح منع النسخ */ }
  }
  return { copied, copy };
}

function PromptBox({ title, text }: { title: string; text: string }) {
  const { copied, copy } = useCopy();
  return (
    <div className="ln-prompt">
      <div className="bar"><b>{title}</b><button onClick={() => copy("p", text)}>{copied ? <><Ic n="check" /> نسخته</> : <><Ic n="copy" /> انسخ</>}</button></div>
      <pre>{text.split("___").map((p, i, a) => <span key={i}>{p}{i < a.length - 1 && <mark>___</mark>}</span>)}</pre>
      {copied && <small role="status">{text.includes("___") ? "الصقه في Claude، وعبّ الفراغ" : "الصقه في Claude"}</small>}
    </div>
  );
}

function TaskCard({ task }: { task: Task }) {
  const { copied, copy } = useCopy();
  return (
    <section className="ln-card ln-task">
      <p className="ln-kicker">طبّقها الحين</p>
      <h2>{task.t}</h2>
      {!!task.steps?.length && <ol className="ln-steps">{task.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>}
      {task.prompt && <PromptBox title="البرومت" text={task.prompt} />}
      {task.prompts?.map((p, i) => <PromptBox key={i} title={`البرومت ${"١٢٣٤٥٦٧٨٩"[i]}: ${p.t}`} text={p.p} />)}
      {!!task.phrases?.length && (
        <ul className="ln-phrases">
          {task.phrases.map((ph, i) => (
            <li key={i}><span>«{ph}»</span><button onClick={() => copy(`ph${i}`, ph)} aria-label={`انسخ: ${ph}`}>{copied === `ph${i}` ? <><Ic n="check" /> نسخته</> : <><Ic n="copy" /> انسخ</>}</button></li>
          ))}
        </ul>
      )}
      {task.tip && <p className="ln-tip">{task.tip}</p>}
      {task.more && <p className="ln-more">{task.more}</p>}
      {task.out && <p className="ln-out-line"><b>النتيجة:</b> {task.out}</p>}
    </section>
  );
}

function FileRow({ f, lesson, session }: { f: FileItem; lesson: string; session: string | null }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function get() {
    setBusy(true); setMsg(null);
    const r = await call<{ url?: string }>("file", { session, id: lesson, fileId: f.id });
    setBusy(false);
    if (r.ok && r.data.url) window.open(r.data.url, "_blank", "noopener"); else setMsg(r.data.error || "تعذّر التنزيل");
  }
  return (
    <li>
      <span className="ic"><Ic n="pdf" /></span>
      <span className="meta"><b>{f.name}</b>{f.d && <small>{f.d}</small>}{msg && <small className="err">{msg}</small>}</span>
      {f.ready ? <button className="v2-btn v2-btn-primary sm" onClick={get} disabled={busy}>{busy ? "يجهّز…" : "افتح"}</button> : <small className="soon">قريباً</small>}
    </li>
  );
}

// ── المشغّل + الأسئلة
type Ctl = { play: () => void; pause: () => void; seek: (t: number) => void };
declare global { interface Window { playerjs?: { Player: new (el: HTMLIFrameElement) => PJ } } }
type PJ = { on: (e: string, cb: (d?: { seconds: number; duration: number }) => void) => void; play: () => void; pause: () => void; setCurrentTime: (t: number) => void };
let pjLoad: Promise<void> | null = null;
const loadPlayerJs = () => (pjLoad ??= new Promise<void>((ok, no) => {
  const s = document.createElement("script");
  s.src = "https://assets.mediadelivery.net/playerjs/playerjs-latest.min.js";
  s.onload = () => ok(); s.onerror = () => no(new Error("playerjs"));
  document.head.appendChild(s);
}));

function Video({ player, quiz, progress, id, session, onEnd }: { player: Player; quiz: Quiz[]; progress: Lesson["progress"]; id: string; session: string | null; onEnd: () => void }) {
  const vRef = useRef<HTMLVideoElement>(null);
  const fRef = useRef<HTMLIFrameElement>(null);
  const ctl = useRef<Ctl | null>(null);
  const answers = useRef<Record<string, number>>({ ...progress.answers });
  const lastSave = useRef(0);
  const [ask, setAsk] = useState<number | null>(null);
  const qs = useMemo(() => [...quiz].map((q, i) => ({ ...q, i })).sort((a, b) => a.t - b.t), [quiz]);

  const onTime = useCallback((t: number) => {
    const pending = qs.find((q) => !answers.current[q.i]);
    if (pending && t >= pending.t) {
      if (t > pending.t + 1.5) ctl.current?.seek(pending.t);   // قفز بعد سؤال ما انجاب
      ctl.current?.pause();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      setAsk(pending.i);
      return;
    }
    if (Math.abs(t - lastSave.current) > 15) { lastSave.current = t; call("progress", { session, id, pos: t }); }
  }, [qs, id, session]);

  const start = progress.done ? 0 : progress.pos;
  useEffect(() => {
    if (player.kind === "mp4") {
      const v = vRef.current!;
      ctl.current = { play: () => { v.play().catch(() => {}); }, pause: () => v.pause(), seek: (t) => { v.currentTime = t; } };
      const tu = () => onTime(v.currentTime);
      const meta = () => { if (start > 5 && start < v.duration - 10) v.currentTime = start; };
      v.addEventListener("timeupdate", tu); v.addEventListener("seeking", tu); v.addEventListener("ended", onEnd); v.addEventListener("loadedmetadata", meta);
      return () => { v.removeEventListener("timeupdate", tu); v.removeEventListener("seeking", tu); v.removeEventListener("ended", onEnd); v.removeEventListener("loadedmetadata", meta); };
    }
    let live = true;
    loadPlayerJs().then(() => {
      if (!live || !fRef.current || !window.playerjs) return;
      const p = new window.playerjs.Player(fRef.current);
      p.on("ready", () => {
        ctl.current = { play: () => p.play(), pause: () => p.pause(), seek: (t) => p.setCurrentTime(t) };
        if (start > 5) p.setCurrentTime(start);
        p.on("timeupdate", (d) => d && onTime(d.seconds));
        p.on("ended", onEnd);
      });
    }).catch(() => {});
    return () => { live = false; };
  }, [player, onTime, onEnd, start]);

  function answered(i: number) {
    answers.current = { ...answers.current, [i]: 1 };
    call("progress", { session, id, answers: answers.current });
    setAsk(null);
    ctl.current?.play();
  }

  const q = ask !== null ? quiz[ask] : null;
  return (
    <div className="ln-video">
      {player.kind === "mp4"
        ? <video ref={vRef} src={player.src} controls playsInline preload="metadata" controlsList="nodownload" />
        : <iframe ref={fRef} src={player.src} loading="lazy" allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen title="فيديو الدرس" />}
      {qs.length > 0 && <span className="ln-qcount">{ar(qs.filter((x) => answers.current[x.i]).length)} من {ar(qs.length)} أسئلة</span>}
      {q && ask !== null && <QuizCard key={ask} q={q} onOk={() => answered(ask)} />}
    </div>
  );
}

function QuizCard({ q, onOk }: { q: Quiz; onOk: () => void }) {
  const [wrong, setWrong] = useState<number[]>([]);
  const [right, setRight] = useState(false);
  const pick = (i: number) => { if (right) return; if (i === q.a) setRight(true); else setWrong((w) => [...w, i]); };
  return (
    <div className="ln-quiz" role="dialog" aria-label="سؤال">
      <div className="box">
        <p className="ln-kicker">سؤال سريع قبل ما نكمّل</p>
        <h3>{q.q}</h3>
        <div className="opts">
          {q.o.map((o, i) => (
            <button key={i} onClick={() => pick(i)} disabled={wrong.includes(i)} className={right && i === q.a ? "ok" : wrong.includes(i) ? "no" : ""}>{o}</button>
          ))}
        </div>
        {right ? (
          <div className="res">{q.why && <p>{q.why}</p>}<button className="v2-btn v2-btn-primary" onClick={onOk} autoFocus>كمّل الدرس</button></div>
        ) : wrong.length > 0 && <p className="hint" role="status">مو هذي. فكّر فيها مرّة ثانية.</p>}
      </div>
    </div>
  );
}

// ── الدخول والحالات
function Login({ onDone }: { onDone: (s: string) => void }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) { setMsg("اكتب بريدك اللي اشتركت به"); return; }
    setBusy(true); setMsg(null);
    const r = await call("login-send", { email: email.trim() });
    setBusy(false);
    if (!r.ok) { setMsg(r.data.error || "تعذّر الإرسال، جرّب بعد قليل"); return; }
    setSent(true); setCode("");
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const r = await call<{ session?: string }>("login-verify", { email: email.trim(), code });
    setBusy(false);
    if (r.ok && r.data.session) return onDone(r.data.session);
    setMsg(r.data.error || "الرمز غير صحيح");
  }
  return (
    <section className="v2-shop-verify ln-login">
      <p className="ln-kicker">الدورة</p>
      <h1>ادخل لدروسك</h1>
      {!sent ? (
        <form onSubmit={send}>
          <p>اكتب البريد اللي اشتركت به، ويوصلك رمز دخول. بلا كلمة مرور.</p>
          <input className="code" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email" inputMode="email" aria-label="البريد" style={{ letterSpacing: 0, fontSize: 18, fontWeight: 500, maxWidth: 360 }} />
          <div className="row"><button className="v2-btn v2-btn-primary" type="submit" disabled={busy || !email}>{busy ? "يرسل…" : "أرسل رمز الدخول"}</button></div>
        </form>
      ) : (
        <form onSubmit={verify}>
          <p>لو بريدك <b dir="ltr">{email.trim()}</b> مشترك في الدورة، وصلك رمز من ٦ أرقام. شيّك على البريد المزعج كذلك.</p>
          <input className="code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" dir="ltr" placeholder="••••••" aria-label="رمز الدخول" />
          <div className="row">
            <button className="v2-btn v2-btn-primary" type="submit" disabled={busy || code.length !== 6}>{busy ? "يتحقّق…" : "دخول"}</button>
            <button className="v2-btn v2-btn-ghost" type="button" onClick={() => send()} disabled={busy}>رمز جديد</button>
            <button className="v2-btn v2-btn-ghost" type="button" onClick={() => { setSent(false); setMsg(null); }} disabled={busy}>بريد ثاني</button>
          </div>
        </form>
      )}
      {msg && <p className="msg" role="alert">{msg}</p>}
    </section>
  );
}

function State({ title, text, spin, cta }: { title: string; text?: string; spin?: boolean; cta?: React.ReactNode }) {
  return <div className="v2-shop-state ln-state">{spin && <span className="spin" aria-hidden />}<h1>{title}</h1>{text && <p>{text}</p>}{cta}</div>;
}

// أيقونات خطّيّة بسيطة (لا إيموجي في الواجهة)
const P: Record<string, string> = {
  check: "M5 12.5l4.5 4.5L19 7.5",
  play: "M8 5.5v13l11-6.5z",
  film: "M4 5h16v14H4zM4 9h16M4 15h16M8 5v4M16 5v4M8 15v4M16 15v4",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  file: "M7 3h7l5 5v13H7zM14 3v5h5",
  pdf: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  out: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  down: "M6 9l6 6 6-6",
  up: "M6 15l6-6 6 6",
  prev: "M15 6l-6 6 6 6",
};
function Ic({ n }: { n: string }) {
  return <svg className="ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={P[n]} /></svg>;
}
