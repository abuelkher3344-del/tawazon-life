/* ============================================================
   Tawazon Life v2.0 — Crisp Reordered Vector Icon System
   Prominent, touch-friendly, soft-tinted icon badges
   ============================================================ */
(function (global) {
  const SVG_PATHS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
    recipes: '<path d="M4 12h16v2a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6v-2Z"/><path d="M7 12V9a5 5 0 0 1 10 0v3"/><path d="M9 5c0-1.1.9-2 2-2"/><path d="M13 5c0-1.1.9-2 2-2"/>',
    analysis: '<path d="M12 3v18"/><path d="M5 7h14"/><path d="m7 7-3 6h6l-3-6Z"/><path d="m17 7-3 6h6l-3-6Z"/><path d="M8 21h8"/>',
    nutrition: '<path d="M12 20c4.5 0 8-3.2 8-8 0-4.2-3.5-8-8-8s-8 3.8-8 8c0 4.8 3.5 8 8 8Z"/><path d="M12 4c0-1.5 1.5-2.5 3-2.5"/><path d="M9 12h6"/><path d="M12 9v6"/>',
    scanner: '<path d="M4 8V6a2 2 0 0 1 2-2h2"/><path d="M16 4h2a2 2 0 0 1 2 2v2"/><path d="M20 16v2a2 2 0 0 1-2 2h-2"/><path d="M8 20H6a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3.5"/><path d="M3 12h2"/><path d="M19 12h2"/>',
    calculator: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8 7h8"/><path d="M8 11h2"/><path d="M12 11h2"/><path d="M16 11h0"/><path d="M8 15h2"/><path d="M12 15h2"/><path d="M16 15v3"/>',
    fitness: '<path d="M6.5 6.5v11"/><path d="M17.5 6.5v11"/><path d="M3.5 9v6"/><path d="M20.5 9v6"/><path d="M6.5 12h11"/>',
    skincare: '<path d="M12 3c3 4 6 7 6 11a6 6 0 1 1-12 0c0-4 3-7 6-11Z"/><path d="M9.5 14.5c.6 1.2 1.8 2 3.2 2"/>',
    bodycare: '<path d="M9 3h6"/><path d="M12 3v3"/><rect x="7" y="6" width="10" height="15" rx="3"/><path d="M10 12h4"/><path d="M12 10v4"/>',
    hygiene: '<path d="M7 11a5 5 0 0 1 10 0"/><path d="M12 6V3"/><path d="M8 15v2"/><path d="M12 14v3"/><path d="M16 15v2"/><path d="M10 19v2"/><path d="M14 19v2"/>',
    dental: '<path d="M7 5c-2.2 0-3.5 2-3 5 .5 3 2 10 4 10 1.4 0 1.8-3.5 4-3.5s2.6 3.5 4 3.5c2 0 3.5-7 4-10 .5-3-.8-5-3-5-1.8 0-3 1-5 1s-3.2-1-5-1Z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1Z"/>',
    audio: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.5a9.5 9.5 0 0 1 0 13"/>',
    water: '<path d="M12 2.5C12 2.5 6 9.2 6 14a6 6 0 0 0 12 0c0-4.8-6-11.5-6-11.5Z"/>',
    fire: '<path d="M12 2c2 3.5 5 5.8 5 10a5 5 0 1 1-10 0c0-2.5 1.2-4.6 2.5-6.2.3 1.4 1.2 2.2 2.5 2.2 0-2-.2-4 0-6Z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    warn: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.9 4.9 1.4 1.4"/><path d="m17.7 17.7 1.4 1.4"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.3 17.7-1.4 1.4"/><path d="m19.1 4.9-1.4 1.4"/>',
    menu: '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>',
    pizza: '<path d="M12 3 3 19c5.5 2.5 12.5 2.5 18 0L12 3Z"/><circle cx="10" cy="13" r="1.2"/><circle cx="14.5" cy="14" r="1.2"/><circle cx="12" cy="9.5" r="1.1"/>',
    juice: '<path d="M7 7h10l-1.3 13a2 2 0 0 1-2 1.8h-3.4a2 2 0 0 1-2-1.8L7 7Z"/><path d="M12 7V3l3-1"/><path d="M6 7h12"/>',
    crown: '<path d="M3 18h18l-1.5-10-4.5 4-3-6-3 6-4.5-4L3 18Z"/>',
    heart: '<path d="M19 14c1.5-1.5 3-3.4 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3.3.9-4.5 2.2C10.8 3.9 9.3 3 7.5 3A5.5 5.5 0 0 0 2 8.5c0 2.1 1.5 4 3 5.5l7 7 7-7Z"/>'
  };

  function icon(name, size = 20, cls = '') {
    const path = SVG_PATHS[name] || SVG_PATHS.home;
    return `<svg class="tw-ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  }

  function badge(name, tone = 'teal', size = 'md') {
    const px = size === 'lg' ? 26 : size === 'sm' ? 18 : 22;
    return `<span class="ico-tile tone-${tone} sz-${size}" aria-hidden="true">${icon(name, px)}</span>`;
  }

  global.TawazonIcons = { icon, badge };
})(window);
