// أيقونات «منبر» — SVG بسيطة وواضحة (خطّ 2px)، تُلوَّن بـ currentColor
(function () {
  const s = (d, vb = 24) => `<svg viewBox="0 0 ${vb} ${vb}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const I = {
    library: s('<path d="M4 19V5a2 2 0 0 1 2-2h4v18H6a2 2 0 0 1-2-2z"/><path d="M10 3h4v18h-4"/><path d="M14 4.5l3.8-1 3.2 16.5-3.8 1z"/>'),
    lesson: s('<path d="M4 5h16M4 10h16M4 15h10M4 20h7"/>'),
    design: s('<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1.4" fill="currentColor"/><circle cx="12" cy="7.5" r="1.4" fill="currentColor"/><circle cx="16" cy="10" r="1.4" fill="currentColor"/><path d="M12 21a3 3 0 0 1 0-6h2a3 3 0 0 0 3-3"/>'),
    logos: s('<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><path d="M17.25 14v6.5M14 17.25h6.5"/>'),
    devices: s('<rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="M15.5 10.5l6-3.5v10l-6-3.5"/>'),
    live: s('<circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/>'),
    rec: s('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5" fill="currentColor" stroke="none"/>'),
    stop: s('<rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" stroke="none"/>'),
    mic: s('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>'),
    camera: s('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>'),
    next: s('<path d="M15 5l-7 7 7 7"/>'),          // التالية (يسار في العربي)
    prev: s('<path d="M9 5l7 7-7 7"/>'),
    up: s('<path d="M5 15l7-7 7 7"/>'),
    down: s('<path d="M5 9l7 7 7-7"/>'),
    zoom: s('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 7.5v6M7.5 10.5h6"/>'),
    band: s('<rect x="3" y="9" width="18" height="6" rx="2" fill="currentColor" fill-opacity=".25"/><path d="M3 5h18M3 19h18"/>'),
    search: s('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
    close: s('<path d="M6 6l12 12M18 6L6 18"/>'),
    plus: s('<path d="M12 5v14M5 12h14"/>'),
    folder: s('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
    file: s('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>'),
    globe: s('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
    check: s('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    trash: s('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>'),
    key: s('<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l2 2M14 9l2 2"/>'),
    copy: s('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),
    // رسومات المشاهد: مستطيل الشاشة + عناصرها (يفهمها أي أحد بنظرة)
    sc_clock: s('<rect x="1.5" y="4" width="21" height="16" rx="2"/><circle cx="12" cy="12" r="4.2"/><path d="M12 9.8V12l1.6 1"/>'),
    sc_person: s('<rect x="1.5" y="4" width="21" height="16" rx="2"/><circle cx="12" cy="10" r="2.6"/><path d="M7 20a5 5 0 0 1 10 0"/><path d="M5 17.5h7" stroke-width="1.6"/>'),
    sc_bookperson: s('<rect x="1.5" y="4" width="21" height="16" rx="2"/><rect x="4" y="7" width="6" height="10" rx="1"/><path d="M13 7h7v10h-7z"/><path d="M15 9.5h3M15 12h3M15 14.5h2" stroke-width="1.4"/><circle cx="7" cy="10.5" r="1.5"/><path d="M5 15.5a2 2 0 0 1 4 0"/>'),
    sc_pageperson: s('<rect x="1.5" y="4" width="21" height="16" rx="2"/><rect x="3.5" y="5.5" width="6" height="13" rx=".8"/><path d="M5 8.5h3M5 11h3M5 13.5h3" stroke-width="1.4"/><circle cx="16" cy="10" r="2.4"/><path d="M12 20a4 4 0 0 1 8 0"/>'),
    sc_book: s('<rect x="1.5" y="4" width="21" height="16" rx="2"/><path d="M12 7.5c-2-1.2-4.5-1.2-6.5 0v9c2-1.2 4.5-1.2 6.5 0 2-1.2 4.5-1.2 6.5 0v-9c-2-1.2-4.5-1.2-6.5 0zM12 7.5v9"/>'),
    sc_reader: s('<rect x="1.5" y="4" width="21" height="16" rx="2"/><circle cx="12" cy="9.5" r="2.4"/><path d="M8.5 15.5l3.5-1.2 3.5 1.2v3.5l-3.5-1.2-3.5 1.2z"/>'),
    sc_cup: s('<rect x="1.5" y="4" width="21" height="16" rx="2"/><path d="M8 10h7v4a3 3 0 0 1-3 3h-1a3 3 0 0 1-3-3z"/><path d="M15 11h1.2a1.5 1.5 0 0 1 0 3H15"/>'),
    sc_screen: s('<rect x="1.5" y="4" width="21" height="16" rx="2"/><rect x="4" y="7" width="10" height="7" rx="1"/><path d="M7.5 16.5h3M9 14v2.5"/><circle cx="18" cy="9.8" r="1.8"/><path d="M15.3 15.5a2.7 2.7 0 0 1 5.4 0"/>'),
    sc_end: s('<rect x="1.5" y="4" width="21" height="16" rx="2"/><path d="M8.5 12.3l2.4 2.4 4.8-5"/>'),
  };
  window.ICON = (name, cls = "ic") => `<span class="${cls}">${I[name] || ""}</span>`;
})();
