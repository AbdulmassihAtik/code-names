import {initPage, localized} from './i18n.mjs';

export function initPlaceholder(game) {
  initPage({
    onLanguageChange(language, t) {
      document.getElementById('placeholder-name').textContent = localized(game.name, language);
      document.getElementById('placeholder-description').textContent = localized(game.description, language);
      document.title = t('placeholderPageTitle', {game: localized(game.name, language)});
      document.querySelector('meta[name="description"]').content = localized(game.description, language);
    }
  });
}
