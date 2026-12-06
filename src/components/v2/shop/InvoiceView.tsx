"use client";

// صفحة الفاتورة الرسميّة لطلب مدفوع: /shop/invoice/?o=<الطلب>&k=<مفتاح الفاتورة>[&l=en][&print=1]
// البيانات من الدالّة «shop» (الإجراء invoice) — نفس ما في إيميل «طلبك جاهز». المفتاح k يفتح الفاتورة فقط
// (لا الملفّات)، فإرسال الرابط لمحاسب الجهة آمن. «تنزيل PDF» = طباعة المتصفّح (العربيّة تُشكَّل صحيحاً،
// بخلاف مكتبات PDF في الخادم). ‎&print=1 (من الإيميل) يفتح نافذة الطباعة تلقائيّاً. ‎?demo=1 فاتورة وهميّة.
// «فاتورة إلى»: المشتري يقدر يجعلها باسم جهة (جمعيّة/شركة/جهة حكوميّة) أو يعدّلها — حتى ٥ مرّات.
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { shopCall } from "@/lib/shop";

type BillTo = { name: string; vat?: string; cr?: string; address?: string };
type Invoice = {
  no: number; noText: string; issuedAt: string; orderRef: string; lang: "ar" | "en";
  seller: { name: string; cr: string; vat_number: string; city: string; country: string; phone: string; website: string };
  billTo: BillTo | null; buyer: { name: string; email: string; phone: string | null };
  items: { title: string; qty: number; unit: number; total: number }[];
  subtotal: number; vat: number; total: number; paid: number; method: "card" | "transfer"; methodRef: string; editsLeft: number;
};

const DEMO: Invoice = {
  no: 12, noText: "INV-000012", issuedAt: new Date().toISOString(), orderRef: "8F2C1D7E", lang: "ar",
  seller: { name: "مؤسسة حروف ودروس", cr: "7054189027", vat_number: "", city: "الرياض", country: "المملكة العربية السعودية", phone: "966504895213", website: "ibrahimsaud.com" },
  billTo: { name: "جمعيّة شباب الخير", cr: "1234", address: "الرياض، حيّ النخيل" },
  buyer: { name: "عبدالله محمد", email: "abdullah@example.com", phone: null },
  items: [{ title: "برنامج بث الدروس العلمية", qty: 1, unit: 299, total: 299 }],
  subtotal: 299, vat: 0, total: 299, paid: 299, method: "card", methodRef: "040012345678", editsLeft: 5,
};

const L = {
  ar: {
    dir: "rtl" as "rtl" | "ltr", title: "فاتورة", taxTitle: "فاتورة ضريبيّة مبسّطة", no: "رقم الفاتورة", date: "تاريخ الإصدار", order: "رقم الطلب",
    seller: "البائع", billTo: "فاتورة إلى", contact: "جهة الاتّصال", cr: "السجلّ التجاريّ", vat: "الرقم الضريبيّ", crOrg: "السجلّ / الترخيص",
    item: "البيان", qty: "الكمّيّة", unit: "سعر الوحدة", total: "المبلغ", subtotal: "المجموع قبل الضريبة", vatLine: "ضريبة القيمة المضافة ١٥٪",
    grand: "الإجمالي", paid: "مدفوعة", paidAmt: "المبلغ المدفوع", method: "طريقة الدفع", ref: "مرجع العمليّة",
    card: "بطاقة (Telr)", transfer: "تحويل بنكيّ", cur: "ر.س", country: "المملكة العربية السعودية",
    print: "تنزيل PDF / طباعة", printHint: "في نافذة الطباعة اختر «حفظ بصيغة PDF».",
    edit: "اجعلها باسم جهة / عدّل «فاتورة إلى»", editTitle: "فاتورة إلى", name: "اسم الجهة", vatIn: "الرقم الضريبيّ", crIn: "السجلّ التجاريّ / رقم الترخيص",
    address: "العنوان / المدينة", opt: "(اختياريّ)", save: "احفظ", saving: "نحفظ…", cancel: "إلغاء", personal: "اجعلها باسمي (بلا جهة)",
    editsLeft: (n: number) => `باقي ${n.toLocaleString("ar-SA")} تعديلات.`, saved: "تمّ — الفاتورة محدّثة.", errName: "اكتب اسم الجهة",
    opening: "نفتح الفاتورة…", bad: "رابط الفاتورة غير صالح", badText: "افتح الرابط اللي وصلك على بريدك، أو راسلني.",
    demo: "معاينة — فاتورة وهميّة.", thanks: "شكراً لتعاملكم.",
  },
  en: {
    dir: "ltr" as "rtl" | "ltr", title: "Invoice", taxTitle: "Simplified Tax Invoice", no: "Invoice no.", date: "Issue date", order: "Order no.",
    seller: "Seller", billTo: "Bill to", contact: "Contact", cr: "Commercial Reg.", vat: "VAT no.", crOrg: "Reg. / License",
    item: "Description", qty: "Qty", unit: "Unit price", total: "Amount", subtotal: "Subtotal (excl. VAT)", vatLine: "VAT 15%",
    grand: "Total", paid: "PAID", paidAmt: "Amount paid", method: "Payment method", ref: "Transaction ref.",
    card: "Card (Telr)", transfer: "Bank transfer", cur: "SAR", country: "Saudi Arabia",
    print: "Download PDF / Print", printHint: "In the print dialog choose “Save as PDF”.",
    edit: "Bill an organization / edit “Bill to”", editTitle: "Bill to", name: "Organization name", vatIn: "VAT number", crIn: "Commercial reg. / license no.",
    address: "Address / city", opt: "(optional)", save: "Save", saving: "Saving…", cancel: "Cancel", personal: "Make it personal (no organization)",
    editsLeft: (n: number) => `${n} edits left.`, saved: "Done — the invoice is updated.", errName: "Enter the organization name",
    opening: "Opening the invoice…", bad: "Invalid invoice link", badText: "Open the link from your email, or contact me.",
    demo: "Preview — sample invoice.", thanks: "Thank you for your business.",
  },
};
type LT = (typeof L)["ar"];

const noSub = () => () => {};
const fmtDate = (iso: string) => {
  const d = new Date(Date.parse(iso) + 3 * 3600_000).toISOString(); // توقيت الرياض — مثل الإيميل
  return `${d.slice(0, 10)} ${d.slice(11, 16)}`;
};
const fmtMoney = (n: number, T: LT) => `${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${T.cur}`;

export default function InvoiceView() {
  const search = useSyncExternalStore(noSub, () => location.search, () => null);
  const q = useMemo(() => {
    if (search === null) return null;
    const p = new URLSearchParams(search);
    return { o: p.get("o") || "", k: p.get("k") || "", en: p.get("l") === "en", print: p.get("print") === "1", demo: p.get("demo") === "1" };
  }, [search]);
  const [fetched, setInv] = useState<Invoice | null>(null);
  const [edited, setEdited] = useState<Invoice | null>(null);
  const [fetchErr, setErr] = useState<string | null>(null);
  const inv = edited ?? (q?.demo ? DEMO : fetched);
  const err = q && !q.demo && (!q.o || !q.k) ? "bad" : fetchErr;

  useEffect(() => {
    if (!q || q.demo || !q.o || !q.k) return;
    let on = true;
    shopCall<Invoice>("invoice", { o: q.o, k: q.k }).then((r) => {
      if (!on) return;
      if (r.ok) setInv(r.data); else setErr(r.data.error || "bad");
    });
    return () => { on = false; };
  }, [q]);

  const T = L[(inv?.lang ?? (q?.en ? "en" : "ar")) as "ar" | "en"];

  // اسم ملفّ الـPDF من عنوان الصفحة، ثمّ الطباعة تلقائيّاً لو جاء من زرّ «تنزيل PDF» في الإيميل.
  useEffect(() => {
    if (!inv) return;
    document.title = `${T.title} ${inv.noText}`;
    if (q?.print) {
      const id = setTimeout(() => window.print(), 600);
      return () => clearTimeout(id);
    }
  }, [inv, q, T]);

  if (!q || (!inv && !err)) return <div className="v2-shop-state"><span className="spin" aria-hidden /><h1>{T.opening}</h1></div>;
  if (!inv) return (
    <div className="v2-shop-state" dir={T.dir}>
      <span className="ic" aria-hidden>⚠︎</span>
      <h1>{T.bad}</h1>
      <p>{err && err !== "bad" && T.dir === "rtl" ? err : T.badText}</p>
    </div>
  );

  return (
    <div className="v2-inv-wrap" dir={T.dir} lang={inv.lang}>
      <div className="v2-inv-bar no-print">
        <button className="v2-btn v2-btn-primary" onClick={() => window.print()}>{T.print}</button>
        <p>{q.demo ? T.demo : T.printHint}</p>
      </div>

      <article className="v2-inv" aria-label={`${T.title} ${inv.noText}`}>
        <header className="v2-inv-head">
          <div>
            <h1>{inv.seller.vat_number ? T.taxTitle : T.title}</h1>
            <p className="no" dir="ltr">{inv.noText}</p>
          </div>
          <span className="paid">{T.paid}</span>
        </header>

        <dl className="v2-inv-meta">
          <div><dt>{T.no}</dt><dd dir="ltr">{inv.noText}</dd></div>
          <div><dt>{T.date}</dt><dd dir="ltr">{fmtDate(inv.issuedAt)}</dd></div>
          <div><dt>{T.order}</dt><dd dir="ltr">{inv.orderRef}</dd></div>
        </dl>

        <div className="v2-inv-parties">
          <section>
            <h2>{T.seller}</h2>
            <p className="who">{inv.seller.name}</p>
            <p>{T.cr}: <span dir="ltr">{inv.seller.cr}</span></p>
            {inv.seller.vat_number && <p>{T.vat}: <span dir="ltr">{inv.seller.vat_number}</span></p>}
            <p>{[inv.seller.city, inv.lang === "ar" ? inv.seller.country : T.country].filter(Boolean).join(inv.lang === "ar" ? "، " : ", ")}</p>
            <p dir="ltr" className="ltr">+{inv.seller.phone.replace(/^\+/, "")}</p>
            {inv.seller.website && <p dir="ltr" className="ltr">{inv.seller.website}</p>}
          </section>
          <section>
            <h2>{T.billTo}</h2>
            {inv.billTo ? (
              <>
                <p className="who">{inv.billTo.name}</p>
                {inv.billTo.vat && <p>{T.vat}: <span dir="ltr">{inv.billTo.vat}</span></p>}
                {inv.billTo.cr && <p>{T.crOrg}: <span dir="ltr">{inv.billTo.cr}</span></p>}
                {inv.billTo.address && <p>{inv.billTo.address}</p>}
                <p className="contact">{T.contact}: {inv.buyer.name} · <span dir="ltr">{inv.buyer.email}</span></p>
              </>
            ) : (
              <>
                <p className="who">{inv.buyer.name}</p>
                <p dir="ltr" className="ltr">{inv.buyer.email}</p>
                {inv.buyer.phone && <p dir="ltr" className="ltr">{inv.buyer.phone}</p>}
              </>
            )}
          </section>
        </div>

        <table className="v2-inv-items">
          <thead><tr><th>{T.item}</th><th className="c">{T.qty}</th><th className="n">{T.unit}</th><th className="n">{T.total}</th></tr></thead>
          <tbody>
            {inv.items.map((x) => (
              <tr key={x.title}><td>{x.title}</td><td className="c">{x.qty}</td><td className="n" dir="ltr">{fmtMoney(x.unit, T)}</td><td className="n" dir="ltr">{fmtMoney(x.total, T)}</td></tr>
            ))}
          </tbody>
        </table>

        <dl className="v2-inv-totals">
          {inv.vat > 0 && <div><dt>{T.subtotal}</dt><dd dir="ltr">{fmtMoney(inv.subtotal, T)}</dd></div>}
          {inv.vat > 0 && <div><dt>{T.vatLine}</dt><dd dir="ltr">{fmtMoney(inv.vat, T)}</dd></div>}
          <div className="grand"><dt>{T.grand}</dt><dd dir="ltr">{fmtMoney(inv.total, T)}</dd></div>
        </dl>

        <dl className="v2-inv-pay">
          <div><dt>{T.paidAmt}</dt><dd dir="ltr">{fmtMoney(inv.paid, T)}</dd></div>
          <div><dt>{T.method}</dt><dd>{inv.method === "card" ? T.card : T.transfer}</dd></div>
          <div><dt>{T.ref}</dt><dd dir="ltr">{inv.methodRef}</dd></div>
        </dl>

        <p className="v2-inv-foot">{T.thanks}</p>
      </article>

      <BillToEditor T={T} inv={inv} q={q} onSaved={setEdited} />
    </div>
  );
}

function BillToEditor({ T, inv, q, onSaved }: { T: LT; inv: Invoice; q: { o: string; k: string; demo: boolean }; onSaved: (i: Invoice) => void }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: inv.billTo?.name || "", vat: inv.billTo?.vat || "", cr: inv.billTo?.cr || "", address: inv.billTo?.address || "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function save(bill: typeof f | null) {
    setMsg(null);
    if (bill && bill.name.trim().length < 2) return setMsg({ ok: false, t: T.errName });
    if (q.demo) {
      onSaved({ ...inv, billTo: bill ? { name: bill.name.trim(), ...(bill.vat ? { vat: bill.vat } : {}), ...(bill.cr ? { cr: bill.cr } : {}), ...(bill.address ? { address: bill.address } : {}) } : null });
      setOpen(false); return setMsg({ ok: true, t: T.saved });
    }
    setBusy(true);
    const r = await shopCall<Invoice>("invoice-billto", { o: q.o, k: q.k, bill });
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, t: (T.dir === "rtl" && r.data.error) || T.bad });
    onSaved(r.data);
    setOpen(false);
    setMsg({ ok: true, t: T.saved });
  }

  if (inv.editsLeft <= 0 && !msg) return null;
  return (
    <section className="v2-inv-edit no-print">
      {!open ? (
        <>
          {inv.editsLeft > 0 && <button className="v2-btn v2-btn-ghost" onClick={() => { setOpen(true); setMsg(null); }}>{T.edit}</button>}
          {msg && <p className={msg.ok ? "ok" : "msg"} role="status">{msg.t}</p>}
        </>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); save(f); }}>
          <h2>{T.editTitle}</h2>
          <label><span>{T.name}</span><input value={f.name} onChange={set("name")} autoComplete="organization" maxLength={120} required /></label>
          <label><span>{T.vatIn} <small>{T.opt}</small></span><input dir="ltr" value={f.vat} onChange={set("vat")} inputMode="numeric" maxLength={20} /></label>
          <label><span>{T.crIn} <small>{T.opt}</small></span><input dir="ltr" value={f.cr} onChange={set("cr")} maxLength={30} /></label>
          <label><span>{T.address} <small>{T.opt}</small></span><input value={f.address} onChange={set("address")} maxLength={200} /></label>
          {msg && <p className={msg.ok ? "ok" : "msg"} role="alert">{msg.t}</p>}
          <div className="row">
            <button className="v2-btn v2-btn-primary" type="submit" disabled={busy}>{busy ? T.saving : T.save}</button>
            <button className="v2-btn v2-btn-ghost" type="button" onClick={() => setOpen(false)} disabled={busy}>{T.cancel}</button>
          </div>
          {inv.billTo && <button className="v2-inv-plain" type="button" onClick={() => save(null)} disabled={busy}>{T.personal}</button>}
          <p className="hint">{T.editsLeft(inv.editsLeft)}</p>
        </form>
      )}
    </section>
  );
}
