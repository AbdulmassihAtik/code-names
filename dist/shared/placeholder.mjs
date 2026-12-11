import {initPage, localized} from './i18n.mjs';

export function initPlaceholder(game) {
  initPage({
    labels: {gameName: game.name},
    onLanguageChange(language, t) {
      document.title = t('placeholderPageTitle', {game: localized(game.name, language)});
      document.querySelector('meta[name="description"]').content = localized(game.description, language);
    }
  });
}
