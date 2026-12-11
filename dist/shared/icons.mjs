const glyphs = {
  "grid": "<rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.5\"/>",
  "monitor": "<rect x=\"2\" y=\"3\" width=\"20\" height=\"14\" rx=\"2\"/><path d=\"M12 17v4m-5 0h10\"/>",
  "help": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M9.4 9a2.7 2.7 0 0 1 5.2 1c0 1.8-2.6 2.1-2.6 4m0 2h.01\"/>",
  "pointer": "<path d=\"M5 3l13.8 9-6.2 1.5-2.4 6.1z\"/>",
  "teams": "<path d=\"M3 19v-2a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v2m1-6a4 4 0 0 1 6 3.5v2\"/> <circle cx=\"8\" cy=\"7.2\" r=\"3\"/><path d=\"M15 4.5a3 3 0 1 1 0 5.5\"/>",
  "turn": "<path d=\"M5 8a8 8 0 0 1 13.2-2.2L21 9m0-5v5h-5M19 16a8 8 0 0 1-13.2 2.2L3 15m0 5v-5h5\"/>",
  "undo": "<path d=\"M20 8H9a6.5 6.5 0 0 0 0 13m7-17 4 4-4 4\"/>",
  "close": "<path d=\"m6 6 12 12M6 18 18 6\"/>",
  "eye": "<path d=\"M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>",
  "expand": "<path d=\"M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6\"/>",
  "check": "<path d=\"m4.5 12 5 5L20 6.5\"/>",
  "flag": "<path d=\"M5 21V3m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0\"/>"
};

export const iconNames = Object.freeze(Object.keys(glyphs));
export const icon = (name, custom = {}) => '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24">' + (custom[name] || glyphs[name] || glyphs.grid) + '</svg>';
