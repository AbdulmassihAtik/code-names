import {labels as sharedLabels} from './strings.mjs';

export const languageKey = 'asmaa.plus.language';

export function readLanguage() {
  try { return localStorage.getItem(languageKey) === 'de' ? 'de' : 'ar'; }
  catch { return 'ar'; }
}

export function localized(text, language) {
  return text[language === 'de' ? 1 : 0];
}

export function translator(language, labels = {}) {
  return (key, values = {}) => {
    const text = labels[key] ?? sharedLabels[key];
    if (!text) throw new Error('Missing translation: ' + key);
    return localized(text, language).replace(/\{(\w+)\}/g, (_, name) => String(values[name]));
  };
}

export function localizeDocument(language, t) {
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll('[data-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.label)); });
  document.querySelectorAll('[data-title]').forEach(el => { el.title = t(el.dataset.title); });
  const toggle = document.getElementById('language');
  if (toggle) {
    toggle.textContent = t('nextLanguage');
    toggle.title = t('language');
    toggle.setAttribute('lang', language === 'ar' ? 'de' : 'ar');
    toggle.dir = language === 'ar' ? 'ltr' : 'rtl';
  }
}

// For pages without game-specific language-change behavior.
export function initPage({labels = {}, onLanguageChange} = {}) {
  let language = readLanguage();
  function apply(value) {
    language = value === 'de' ? 'de' : 'ar';
    const t = translator(language, labels);
    localizeDocument(language, t);
    onLanguageChange?.(language, t);
  }
  document.getElementById('language')?.addEventListener('click', () => {
    apply(language === 'ar' ? 'de' : 'ar');
    try { localStorage.setItem(languageKey, language); } catch {}
  });
  window.addEventListener('storage', event => {
    if (event.key === languageKey || event.key === null) apply(event.newValue);
  });
  apply(language);
}
