import {initPage} from '../shared/i18n.mjs';
import {labels} from './strings.mjs';

const form = document.getElementById('access-form');
const error = document.getElementById('access-error');
const submit = document.getElementById('submit');
let translate, errorKey;
initPage({labels, onLanguageChange(language, t) {
  translate = t;
  if (errorKey) error.textContent = t(errorKey);
}});

form.addEventListener('submit', async event => {
  event.preventDefault();
  submit.disabled = true;
  error.hidden = true;
  errorKey = undefined;
  try {
    const body = new URLSearchParams(new FormData(form));
    body.set('next', new URLSearchParams(location.search).get('next') || '/');
    const response = await fetch('/auth/login', {method: 'POST', headers: {Accept: 'application/json'}, body, credentials: 'same-origin'});
    if (response.ok) {
      // The server validates the destination. Preserve a display link's fragment.
      const {next} = await response.json();
      const destination = new URL(next, location.origin);
      if (destination.origin !== location.origin) throw new Error('Invalid destination');
      if (location.hash) destination.hash = location.hash;
      location.replace(destination.href);
      return;
    }
    errorKey = response.status === 401 ? 'accessIncorrect' : response.status === 429 ? 'accessLimited' : 'accessUnavailable';
  } catch { errorKey = 'accessUnavailable'; }
  finally { submit.disabled = false; }
  error.textContent = translate(errorKey);
  error.hidden = false;
  document.getElementById('pin').focus();
});
