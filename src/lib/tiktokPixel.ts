"use client";

// بكسل تيك توك (حساب الإعلانات ibrahimsaudStudio0116، مجموعة البيانات «Ibrahim Saud»).
// يُحمَّل في صفحات المتجر فقط (ShopItemView + ThanksView)، لا في الموقع كلّه.
// الأحداث: ViewContent (صفحة المنتج) ← InitiateCheckout («اطلب» بعد صحّة النموذج) ← CompletePayment (طلب مدفوع).
// المبالغ بالريال كما في جدول shop_products.
export const TIKTOK_PIXEL_ID = "CMJ6TV3C77U667VEBQ00";

type Ttq = unknown[] & {
  methods: string[];
  setAndDefer: (o: Record<string, unknown>, m: string) => void;
  instance: (id: string) => unknown;
  load: (id: string, opts?: Record<string, unknown>) => void;
  page: () => void;
  track: (event: string, props?: Record<string, unknown>, opts?: { event_id?: string }) => void;
  _i?: Record<string, unknown>; _t?: Record<string, number>; _o?: Record<string, unknown>;
};
declare global { interface Window { ttq?: Ttq; TiktokAnalyticsObject?: string } }

let loaded = false;

/** الكود الرسميّ لتيك توك (base code) — يحمّل events.js مرّة واحدة ويسجّل page(). */
export function ttqLoad() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  /* eslint-disable */
  (function (w: any, d: Document, t: string) {
    w.TiktokAnalyticsObject = t;
    const ttq = (w[t] = w[t] || []);
    ttq.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie", "holdConsent", "revokeConsent", "grantConsent"];
    ttq.setAndDefer = function (o: any, e: string) { o[e] = function () { o.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; };
    for (let i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]);
    ttq.instance = function (id: string) { const e = ttq._i[id] || []; for (let n = 0; n < ttq.methods.length; n++) ttq.setAndDefer(e, ttq.methods[n]); return e; };
    ttq.load = function (e: string, n?: any) {
      const r = "https://analytics.tiktok.com/i18n/pixel/events.js";
      ttq._i = ttq._i || {}; ttq._i[e] = []; ttq._i[e]._u = r; ttq._t = ttq._t || {}; ttq._t[e] = +new Date(); ttq._o = ttq._o || {}; ttq._o[e] = n || {};
      const s = d.createElement("script"); s.type = "text/javascript"; s.async = true; s.src = r + "?sdkid=" + e + "&lib=" + t;
      const f = d.getElementsByTagName("script")[0]; f.parentNode!.insertBefore(s, f);
    };
    ttq.load(TIKTOK_PIXEL_ID);
    ttq.page();
  })(window, document, "ttq");
  /* eslint-enable */
}

export function ttqTrack(event: string, props: Record<string, unknown>, eventId?: string) {
  try {
    ttqLoad();
    window.ttq?.track(event, props, eventId ? { event_id: eventId } : undefined);
  } catch { /* البكسل لا يكسر الشراء أبداً */ }
}

/** محتوى المنتج بصيغة تيك توك. */
export const ttqContent = (sku: string, name: string, value: number) => ({
  contents: [{ content_id: sku.split("@")[0], content_type: "product", content_name: name, quantity: 1, price: value }],
  value,
  currency: "SAR",
});

/** شراء مكتمل — مرّة واحدة لكلّ طلب على هذا الجهاز (صفحة الشكر تُفتح أيضاً من رابط الإيميل لاحقاً). */
export function ttqPurchase(orderId: string, sku: string, name: string, value: number, paidAt: string | null) {
  // طلب قديم يُفتح من الإيميل بعد أيّام لا يُحسب شراءً من الإعلان
  if (paidAt && Date.now() - Date.parse(paidAt) > 2 * 864e5) return;
  const key = "ttq-paid-" + orderId;
  try { if (localStorage.getItem(key)) return; localStorage.setItem(key, "1"); } catch { /* تخزين مقفل: event_id يمنع التكرار عند تيك توك */ }
  ttqTrack("CompletePayment", ttqContent(sku, name, value), "order-" + orderId);
}
