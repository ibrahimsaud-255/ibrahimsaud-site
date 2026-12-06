"use client";

// شريط سعر ثابت أسفل الجوّال: يظهر بعد ما ينزل الزائر عن الواجهة، ويختفي إذا وصل لوحة الشراء.
import { useEffect, useState } from "react";
import type { ShopItem } from "@/lib/shop";
import ShopPrice from "./ShopPrice";

export default function StickyBuy({ item, label }: { item: ShopItem; label: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const buy = document.getElementById("buy");
    // يظهر بمجرّد ما تخرج أزرار الواجهة من الشاشة (على الجوال تخرج بسرعة) — وإلا بعد ٧٠٠ بكسل.
    const heroCta = document.querySelector(".v2-shop-hero .ctas");
    let buyVisible = false, heroVisible = !!heroCta;
    const io = buy ? new IntersectionObserver(([e]) => { buyVisible = e.isIntersecting; update(); }, { threshold: 0.1 }) : null;
    if (buy && io) io.observe(buy);
    const io2 = heroCta ? new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; update(); }) : null;
    if (heroCta && io2) io2.observe(heroCta);
    function update() { setShow((heroCta ? !heroVisible && window.scrollY > 200 : window.scrollY > 700) && !buyVisible); }
    window.addEventListener("scroll", update, { passive: true });
    update();
    return () => { window.removeEventListener("scroll", update); io?.disconnect(); io2?.disconnect(); };
  }, []);
  return (
    <div className="v2-shop-sticky" data-show={show ? "1" : "0"} aria-hidden={!show}>
      <span className="p"><ShopPrice sku={item.sku} fallback={item.fallbackPrice} lang={item.lang} /></span>
      <a className="v2-btn v2-btn-primary sm" href="#buy" tabIndex={show ? 0 : -1}>{label}</a>
    </div>
  );
}
