const key = 'asmaa.plus.design';
const designs = ['studio', 'arcade', 'index'];

export function initDesign() {
  const slot = document.getElementById('design');
  if (!slot) return () => {};
  slot.innerHTML = '<span></span><input type="range" min="0" max="2" step="1"><strong></strong>';
  const slider = slot.querySelector('input');
  let current, translate;
  try { current = localStorage.getItem(key); } catch {}
  function apply(value) {
    current = designs.includes(value) ? value : designs[0];
    document.documentElement.dataset.design = current;
    slider.value = designs.indexOf(current);
    slider.setAttribute('aria-valuetext', translate(current));
    slider.setAttribute('aria-label', translate('design'));
    slot.querySelector('span').textContent = translate('design');
    slot.querySelector('strong').textContent = translate(current);
  }
  slider.oninput = () => {
    apply(designs[slider.value]);
    try { localStorage.setItem(key, current); } catch {}
  };
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(event.newValue);
  });
  return translator => {
    translate = translator;
    apply(current);
  };
}
