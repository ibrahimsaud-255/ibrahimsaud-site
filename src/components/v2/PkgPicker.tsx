"use client";

// بطاقة باقة بخيارات جاهزة (مثل عدد حلقات البودكاست في الجلسة): الزائر يختار، فيتغيّر السعر
// والتوفير وأزرار الدفع معاً. السعر المعروض دائماً المبلغ كامل، والنصف خيار عند الدفع.
// كلّ خيار له رابطا تلر (full/half) في paylinks.json بمعرّفه — وبلا رابط يرجع الزرّ واتساب.
import { useState } from "react";
import type { PkgOption } from "@/lib/v2";

type Links = Record<string, { full?: string; half?: string }>;

export default function PkgPicker({ name, q, hint, options, items, links, wa }: {
  name: string;
  q: string;
  hint?: string; // تحت السعر حين الخيار بلا توفير
  options: PkgOption[];
  items: string[];
  links: Links;
  wa: string; // رقم واتساب (site.whatsapp)
}) {
  const [i, setI] = useState(0);
  const o = options[i];
  const pay = links[o.id] || {};
  const ask = (what: string) => `https://wa.me/${wa}?text=${encodeURIComponent(`السلام عليكم، مهتمّ بباقة «${what}»`)}`;
  return (
    <>
      <div className="pick" role="radiogroup" aria-label={q}>
        <span className="pick-q">{q}</span>
        <div className="seg">
          {options.map((x, k) => (
            <button key={x.id} type="button" role="radio" aria-checked={k === i} className={k === i ? "on" : ""} onClick={() => setI(k)}>{x.label}</button>
          ))}
        </div>
      </div>
      <div className="price" aria-live="polite">{o.price}<small>ريال</small></div>
      <span className={`save ${o.save ? "" : "none"}`}>{o.save ? `وفّرت ${o.save} ريال` : hint}</span>
      <ul>{items.map((it) => <li key={it}>{it}</li>)}</ul>
      <div className="act">
        {pay.full || pay.half ? (
          <>
            {pay.full && <a className="v2-btn v2-btn-primary" href={pay.full} target="_blank" rel="noopener">ادفع {o.price} ريال</a>}
            {pay.half && <a className={`v2-btn ${pay.full ? "v2-btn-ghost" : "v2-btn-primary"}`} href={pay.half} target="_blank" rel="noopener">ادفع النصف الآن: {o.half}</a>}
            <span className="pay-note">والنصف الثاني عند التسليم. وبعد الدفع أتواصل معك لموعد التصوير.</span>
          </>
        ) : (
          <a className="v2-btn v2-btn-primary" href={ask(`${o.title} (${o.price} ريال)`)} target="_blank" rel="noopener">اطلبها</a>
        )}
        <a className="v2-link" href={ask(`${name} — موسم كامل`)} target="_blank" rel="noopener">موسم كامل؟ اطلب عرض سعر <span className="chev">‹</span></a>
      </div>
    </>
  );
}
