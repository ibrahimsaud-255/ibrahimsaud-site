"use client";

// مبدّل اللغة المختصر للجوال: قائمة منسدلة واحدة بدل صفّ أسماء اللغات (على الكمبيوتر يبقى الصفّ).
import { LANG_NAMES, langPath } from "@/lib/shopIntl";

export default function LangSelect({ lang }: { lang: string }) {
  return (
    <label className="v2-shop-langsel">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" /></svg>
      <select aria-label="Language" value={lang} onChange={(e) => location.assign(langPath(e.target.value))}>
        {Object.entries(LANG_NAMES).map(([code, label]) => <option key={code} value={code} lang={code}>{label}</option>)}
      </select>
    </label>
  );
}
