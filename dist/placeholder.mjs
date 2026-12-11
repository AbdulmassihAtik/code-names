import {translator} from './strings.mjs';

const langKey = 'asmaa.plus.language';
let language = 'ar';
try { if (localStorage.getItem(langKey) === 'de') language = 'de'; } catch {}

function localize() {
  const t = translator(language);
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll('[data-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.label)); });
  document.querySelectorAll('[data-title]').forEach(el => { el.title = t(el.dataset.title); });
  document.title = t('placeholderPageTitle', {game: document.getElementById('placeholder-name').textContent});
  document.querySelector('meta[name="description"]').content = t('placeholderDescription');
  const toggle = document.getElementById('language');
  toggle.textContent = t('nextLanguage');
  toggle.title = t('language');
  toggle.setAttribute('lang', language === 'ar' ? 'de' : 'ar');
  toggle.dir = language === 'ar' ? 'ltr' : 'rtl';
}

document.getElementById('language').addEventListener('click', () => {
  language = language === 'ar' ? 'de' : 'ar';
  localize();
  try { localStorage.setItem(langKey, language); } catch {}
});

window.addEventListener('storage', event => {
  if (event.key === langKey || event.key === null) {
    language = event.newValue === 'de' ? 'de' : 'ar';
    localize();
  }
});

localize();
