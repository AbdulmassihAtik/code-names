const glyphs={
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  monitor:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-5 0h10"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.4 9a2.7 2.7 0 0 1 5.2 1c0 1.8-2.6 2.1-2.6 4m0 2h.01"/>',
  pointer:'<path d="M5 3l13.8 9-6.2 1.5-2.4 6.1z"/>',
  teams:'<path d="M3 19v-2a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v2m1-6a4 4 0 0 1 6 3.5v2"/> <circle cx="8" cy="7.2" r="3"/><path d="M15 4.5a3 3 0 1 1 0 5.5"/>',
  turn:'<path d="M5 8a8 8 0 0 1 13.2-2.2L21 9m0-5v5h-5M19 16a8 8 0 0 1-13.2 2.2L3 15m0 5v-5h5"/>',
  undo:'<path d="M20 8H9a6.5 6.5 0 0 0 0 13m7-17 4 4-4 4"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>', eye:'<path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  expand:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  check:'<path d="m4.5 12 5 5L20 6.5"/>', flag:'<path d="M5 21V3m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0"/>',
  falcon:'<path d="M2.5 14.5 10 5l6 1.2 5 5.2-6-.7-1.8 3.2L7 19.8l1.8-6.1z"/><path d="m14.5 8.2 1 .5"/>',
  wolf:'<path d="m3.2 4.4 5.6 3.4a8.6 8.6 0 0 1 6.4 0l5.6-3.4-1.4 10.2-7.4 6-7.4-6z"/><path d="m7.2 12.2 2.5 1.5m7.1-1.5-2.5 1.5m-3.7 2.8H13L12 18z"/>',
  tiger:'<path d="M5.7 7.5C1 5 4 1.8 7.6 4.8l1.1 1a10 10 0 0 1 6.6 0l1.1-1C20 1.8 23 5 18.3 7.5c3.3 5.7 1.3 11.6-6.3 13-7.6-1.4-9.6-7.3-6.3-13Z"/><path d="m8.5 7.5 1.5 2m2-3v3m3.5-2L14 9.5m-9 3 3 1m11-1-3 1m-5.2 2h2.4L12 17z"/>',
  bear:'<path d="M5 9C.8 6.5 3.2 2.5 6.4 4.3c1 .6 1.4 1.4 1.6 2.2a11 11 0 0 1 8 0c.2-.8.6-1.6 1.6-2.2 3.2-1.8 5.6 2.2 1.4 4.7 2.6 7-.4 10.8-7 10.8S2.4 16 5 9Z"/><path d="M8.4 12h.1m7 0h.1m-5.1 3.1h3L12 17z"/>',
  trap:'<path d="m12 3 10 17H2zM12 9v4m0 3h.01"/>', neutral:'<circle cx="12" cy="12" r="7"/>'
};
export const icon=name=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24">'+(glyphs[name]||glyphs.grid)+'</svg>';
