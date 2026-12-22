"use client";

// لوحة الشراء: الاسم والبريد والجوال ← الدالّة «shop» تنشئ الطلب بسعر الجدول ← صفحة دفع تلر.
// النصوص من shopUi حسب لغة المنتج (عربيّ افتراضيّاً، روسيّ لنسخة روسيا).
import { useState } from "react";
import { shopCall, type ShopItem } from "@/lib/shop";
import { money, shopT, usdApprox } from "@/lib/shopUi";
import { waHref } from "@/lib/v2";
import { geo, localApprox, urlCoupon, useLive } from "./ShopPrice";
import { ttqContent, ttqTrack } from "@/lib/tiktokPixel";

// «فاتورة باسم جهة» (جمعيّة/شركة/جهة حكوميّة تدفع أو تعوّض): اختياريّ ومطويّ — يُخزَّن على الطلب (bill_to)
// ويظهر «فاتورة إلى» في الفاتورة، والمشتري جهة الاتّصال. يُعدَّل بعد الشراء من صفحة الفاتورة.
const BILL = {
  ar: { toggle: "أحتاج فاتورة باسم جهة (جمعيّة / شركة)", name: "اسم الجهة", vat: "الرقم الضريبيّ", cr: "السجلّ التجاريّ / رقم الترخيص", address: "العنوان / المدينة", opt: "(اختياريّ)", err: "اكتب اسم الجهة", hint: "تصدر الفاتورة باسم الجهة، وأنت جهة الاتّصال فيها. تقدر تعدّلها بعد الشراء." },
  en: { toggle: "I need the invoice in an organization's name", name: "Organization name", vat: "VAT number", cr: "Commercial reg. / license no.", address: "Address / city", opt: "(optional)", err: "Enter the organization name", hint: "The invoice is issued to the organization, with you as the contact. You can edit it after purchase." },
};

export default function BuyPanel({ item }: { item: ShopItem }) {
  const T = shopT(item.lang);
  const foreign = !!item.lang && item.lang !== "ar";
  const fmt = (n: number) => money(n, item.lang);
  const { price, active, country, coupon, couponError } = useLive(item.sku, item.fallbackPrice);
  const approx = foreign ? usdApprox(price) : localApprox(price, country);
  const saleOn = !!item.sale && Date.now() < Date.parse(item.sale.until);
  const was = saleOn ? item.sale!.was[price] : undefined;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const B = BILL[foreign ? "en" : "ar"];
  const [org, setOrg] = useState(false);
  const [bill, setBill] = useState({ name: "", vat: "", cr: "", address: "" });
  const setB = (k: keyof typeof bill) => (e: React.ChangeEvent<HTMLInputElement>) => setBill((b) => ({ ...b, [k]: e.target.value }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  function check(): boolean {
    setErr(null);
    if (name.trim().length < 2) { setErr(T.errName); return false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) { setErr(T.errEmail); return false; }
    if (org && bill.name.trim().length < 2) { setErr(B.err); return false; }
    return true;
  }

  async function buy(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !check()) return;
    setBusy(true);
    ttqTrack("InitiateCheckout", ttqContent(item.sku, item.name, price));
    // صفحة الشكر (عودة تلر) تعرض لغة المشتري قبل ما يوصل الطلب
    try { if (foreign) localStorage.setItem("shop-lang", item.lang!); else localStorage.removeItem("shop-lang"); } catch { /* تخزين مقفل */ }
    const code = coupon?.code || urlCoupon();
    const r = await shopCall<{ url?: string }>("checkout", { sku: item.sku, lang: item.lang || "ar", name: name.trim(), email: email.trim(), phone: phone.trim(), ...geo(), ...(code ? { coupon: code } : {}), ...(org ? { bill } : {}) });
    if (r.ok && r.data.url) {
      window.location.assign(r.data.url);
      return;
    }
    // رسائل الخادم عربيّة — في النسخ الأخرى نعرض رسالة عامّة بلغتها
    setErr((!foreign && r.data.error) || T.errStart);
    setBusy(false);
  }

  const soon = active === false;

  return (
    <div className="v2-shop-buy" id="buy">
      <div className="head">
        <h2>{item.name}</h2>
        <p className="fmt">{item.format}</p>
        {item.buyNote && <p className="ios-note">{item.buyNote}</p>}
        <div style={{ visibility: active === null ? "hidden" : undefined }}>
          {coupon ? <p className="sale"><span>{foreign ? "Your special price" : "سعر خاصّ لك"}</span><s>{fmt(coupon.was)}</s></p>
            : was && was > price && <p className="sale"><span>{item.sale!.label}</span><s>{fmt(was)}</s></p>}
          <p className="price" aria-live="polite">{fmt(price)}</p>
          {coupon?.email && <p className="vat" dir={T.dir}>{foreign ? `For ${coupon.email} — write this email below` : `مخصّص لبريد ${coupon.email} — اكتبه في خانة البريد`}</p>}
          {couponError && !foreign && <p className="vat">{couponError}</p>}
          {!coupon && was && was > price && <p className="vat">{T.saleEnds(fmt(was))}</p>}
        </div>
        {approx && <p className="vat" dir={T.dir}>{approx} {T.approxTail}</p>}
        <p className="vat">{T.oneTime}</p>
      </div>

      {soon ? (
        <div className="soon">
          <p>{item.presale ? T.soonSeats : T.soonNA}{T.soonTail}</p>
          <a className="v2-btn v2-btn-primary" href={waHref(T.soonWa(item.name))} target="_blank" rel="noopener">{T.soonBtn}</a>
        </div>
      ) : (
        <form onSubmit={buy} noValidate>
          <label>
            <span>{T.name}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required maxLength={80} />
          </label>
          <label>
            <span>{T.email} <small>{T.emailNote}</small></span>
            <input type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" required maxLength={120} />
          </label>
          <label>
            <span>{T.phone} <small>{T.optional}</small></span>
            <input type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" inputMode="tel" placeholder={T.phonePh} maxLength={16} />
          </label>
          <div className="org">
            <label className="org-toggle">
              <input type="checkbox" checked={org} onChange={(e) => setOrg(e.target.checked)} />
              <span>{B.toggle}</span>
            </label>
            {org && (
              <div className="org-fields">
                <label>
                  <span>{B.name}</span>
                  <input value={bill.name} onChange={setB("name")} autoComplete="organization" maxLength={120} required />
                </label>
                <label>
                  <span>{B.vat} <small>{B.opt}</small></span>
                  <input dir="ltr" value={bill.vat} onChange={setB("vat")} inputMode="numeric" maxLength={20} placeholder="3xxxxxxxxxxxxx3" />
                </label>
                <label>
                  <span>{B.cr} <small>{B.opt}</small></span>
                  <input dir="ltr" value={bill.cr} onChange={setB("cr")} maxLength={30} />
                </label>
                <label>
                  <span>{B.address} <small>{B.opt}</small></span>
                  <input value={bill.address} onChange={setB("address")} autoComplete="street-address" maxLength={200} />
                </label>
                <p className="org-hint">{B.hint}</p>
              </div>
            )}
          </div>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="v2-btn v2-btn-primary" type="submit" disabled={busy || active === null}>
            {busy ? T.paying : T.pay(fmt(price))}
          </button>
          <ul className="trust">
            {T.trust.map((t) => <li key={t}>{t}</li>)}
          </ul>
          {item.sku === "lessons-broadcast" && <p className="kit-link">مو جاهز تشتري الحين؟ <a className="v2-link" href="/lessons-broadcast/kit/" style={{ fontSize: 14 }}>خذ قائمة تجهيز المسجد للبث مجّاناً</a></p>}
          {!foreign && <p className="owned">اشتريته قبل؟ <a className="v2-link" href="/account/" style={{ fontSize: 14 }}>نزّل آخر إصدار من حسابي</a></p>}
        </form>
      )}
    </div>
  );
}
