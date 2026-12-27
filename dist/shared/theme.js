(() => {
  const storageKey = 'asmaa.appearance.v1';
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  let preference = 'system';

  if (root.dataset.design) {
    try {
      const design = localStorage.getItem('asmaa.plus.design');
      if (design === 'arcade' || design === 'index') root.dataset.design = design;
    } catch {}
    if (themeColor) {
      const syncColor = () => {
        themeColor.content = root.dataset.design === 'index' ? '#123a33' : '#201c38';
      };
      syncColor();
      new MutationObserver(syncColor).observe(root, {attributeFilter: ['data-design']});
    }
  }

  function apply(value) {
    preference = value === 'dark' || value === 'light' ? value : 'system';
    const dark = preference === 'dark' || (preference === 'system' && system.matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    if (themeColor && !root.dataset.design) themeColor.content = dark ? '#181b25' : '#1c1c30';
    const picker = document.getElementById('appearance');
    if (picker) picker.value = preference;
  }

  try {
    preference = localStorage.getItem(storageKey);
  } catch { /* The system setting is available without storage. */ }
  apply(preference);

  system.addEventListener('change', () => apply(preference));
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) apply(event.newValue);
  });
  document.addEventListener('DOMContentLoaded', () => {
    const picker = document.getElementById('appearance');
    if (!picker) return;
    picker.value = preference;
    picker.addEventListener('change', () => {
      apply(picker.value);
      try { localStorage.setItem(storageKey, preference); }
      catch { /* The selection still applies to this window. */ }
    });
  });
})();
