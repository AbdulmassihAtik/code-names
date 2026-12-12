import {localized} from '../../shared/i18n.mjs';
import {ageGroups, categories, questions} from '../../shared/trivia-bank.mjs';

export const byId = id => document.getElementById(id);

export function setOptions(select, options, value) {
  select.replaceChildren(...options.map(([id, label]) => new Option(label, id)));
  if (options.some(([id]) => id === value)) select.value = value;
}

export function getQuestionBank(edits) {
  const defaults = questions.filter(question => !Object.hasOwn(edits, question.id));
  return [...defaults, ...Object.values(edits).filter(Boolean)];
}

export function initBankEditor({edits, onChange}) {
  const category = byId('edit-category');
  const age = byId('edit-age');
  const select = byId('edit-question');
  const remove = byId('delete-question');
  const message = byId('editor-message');
  const prompts = [byId('prompt-ar'), byId('prompt-de')];
  const answers = [byId('answer-ar'), byId('answer-de')];
  let language, t;
  let messageKey = '';

  function renderSelection(value) {
    const pool = getQuestionBank(edits).filter(question =>
      question.category === category.value && question.age === age.value
    );
    setOptions(select, [
      ['', t('newQuestion')],
      ...pool.map(question => [question.id, localized(question.prompt, language)])
    ], value);
    remove.disabled = !select.value;
  }

  function loadFields() {
    const question = getQuestionBank(edits).find(entry => entry.id === select.value);
    prompts.forEach((field, index) => { field.value = question?.prompt[index] ?? ''; });
    answers.forEach((field, index) => { field.value = question?.answer[index] ?? ''; });
    remove.disabled = !question;
    messageKey = '';
    message.textContent = '';
  }

  function setMessage(key) {
    messageKey = key;
    message.textContent = t(key);
  }

  for (const filter of [category, age]) {
    filter.addEventListener('change', () => {
      renderSelection('');
      loadFields();
    });
  }
  select.addEventListener('change', loadFields);

  byId('editor-form').addEventListener('submit', event => {
    event.preventDefault();
    const prompt = prompts.map(field => field.value.trim());
    const answer = answers.map(field => field.value.trim());
    if ([...prompt, ...answer].some(value => !value)) {
      setMessage('blankQuestion');
      return;
    }
    const id = select.value || 'custom-' + crypto.randomUUID();
    edits[id] = {id, category: category.value, age: age.value, prompt, answer};
    renderSelection(id);
    setMessage('savedQuestion');
    onChange();
  });

  remove.addEventListener('click', () => {
    if (!select.value || !confirm(t('confirmDelete'))) return;
    const id = select.value;
    if (questions.some(question => question.id === id)) edits[id] = null;
    else delete edits[id];
    renderSelection('');
    loadFields();
    setMessage('deletedQuestion');
    onChange();
  });

  return function localize(nextLanguage, translator) {
    language = nextLanguage;
    t = translator;
    const selected = select.value;
    setOptions(category, Object.entries(categories).map(([id, name]) => [id, localized(name, language)]), category.value);
    setOptions(age, ageGroups.map(group => [group, group.replace('-', '–')]), age.value);
    renderSelection(selected);
    message.textContent = messageKey ? t(messageKey) : '';
  };
}
