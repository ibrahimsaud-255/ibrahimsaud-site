"use client";

// الجوال (≤ ٤٨٠): الأقسام الثانويّة (.v2-shop-extra) مطويّة خلف زرّ «التفاصيل» — الصفحة تبقى: الواجهة، الفكرة،
// الشراء، الأسئلة. الحالة في data-more على <main id="top"> (CSS يخفي بها؛ على الكمبيوتر لا أثر لها).
// أيّ رابط داخليّ (#inside، #specs…) يشير لقسم مطويّ يفتح التفاصيل قبل التمرير إليه.
import { useEffect, useState } from "react";

const TXT: Record<string, [string, string]> = {
  ar: ["التفاصيل: المزايا، الأجهزة، المتطلّبات", "إخفاء التفاصيل"],
  en: ["Details: features, devices, requirements", "Hide details"],
  ru: ["Подробнее: возможности, устройства, требования", "Скрыть подробности"],
  fr: ["Détails : fonctions, appareils, configuration", "Masquer les détails"],
  de: ["Details: Funktionen, Geräte, Anforderungen", "Details ausblenden"],
  tr: ["Ayrıntılar: özellikler, cihazlar, gereksinimler", "Ayrıntıları gizle"],
  id: ["Detail: fitur, perangkat, persyaratan", "Sembunyikan detail"],
  ur: ["تفصیلات: خصوصیات، آلات، ضروریات", "تفصیلات چھپائیں"],
  fa: ["جزئیات: ویژگی‌ها، دستگاه‌ها، نیازمندی‌ها", "پنهان کردن جزئیات"],
  ps: ["جزییات: ځانګړتیاوې، وسایل، اړتیاوې", "جزییات پټ کړئ"],
  ckb: ["وردەکاری: تایبەتمەندی، ئامێرەکان، پێداویستی", "شاردنەوەی وردەکاری"],
};

export default function MoreToggle({ lang = "ar" }: { lang?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const main = document.getElementById("top");
    if (!main) return;
    const openIfHidden = (id: string) => {
      const el = id ? document.getElementById(id) : null;
      if (el && el.closest(".v2-shop-extra") && main.dataset.more !== "1") { main.dataset.more = "1"; setOpen(true); }
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      if (a) openIfHidden(a.getAttribute("href")!.slice(1));
    };
    openIfHidden(location.hash.slice(1));
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  function toggle() {
    const main = document.getElementById("top");
    const next = !open;
    if (main) main.dataset.more = next ? "1" : "0";
    setOpen(next);
  }
  const [show, hide] = TXT[lang] || TXT.en;
  return (
    <div className="v2-shop-more">
      <button type="button" aria-expanded={open} onClick={toggle}>
        <span>{open ? hide : show}</span>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={open ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} /></svg>
      </button>
    </div>
  );
}
