import {initDesign} from '../../shared/design.mjs';
import {initPage, localized} from '../../shared/i18n.mjs';
import game from './manifest.mjs';
import {labels, questionSets} from './strings.mjs';

const setup = document.getElementById('setup');
const playerCount = document.getElementById('player-count');
const ageGroup = document.getElementById('age-group');
const play = document.getElementById('play');
const currentPlayer = document.getElementById('current-player');
const progress = document.getElementById('progress');
const questionHeading = document.getElementById('question');
const answers = [...document.querySelectorAll('.answer')];
const feedback = document.getElementById('feedback');
const nextTurn = document.getElementById('next-turn');
const results = document.getElementById('results');
const outcome = document.getElementById('outcome');
const scores = document.getElementById('scores');
const scoreList = document.getElementById('score-list');

let language;
let t;
let numberFormat;
let quiz = null;

function playerName(index) {
  return t('player', {number: numberFormat.format(index + 1)});
}

function selectQuestions(questions, count) {
  const shuffled = [...questions];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
  }
  return shuffled.slice(0, count);
}

function render() {
  const question = quiz?.questions[quiz.turn];
  setup.hidden = Boolean(quiz);
  play.hidden = !question;
  results.hidden = !quiz || Boolean(question);
  scores.hidden = !quiz;
  if (!quiz) return;

  quiz.points.forEach((points, index) => {
    const row = scoreList.children[index];
    row.textContent = t('score', {player: playerName(index), points: numberFormat.format(points)});
    row.toggleAttribute('data-current', Boolean(question) && index === quiz.turn);
  });

  if (!question) {
    const highest = Math.max(...quiz.points);
    const leaders = quiz.points.flatMap((points, index) => points === highest ? [playerName(index)] : []);
    const names = new Intl.ListFormat(language).format(leaders);
    outcome.textContent = leaders.length === 1 ? t('winner', {player: names}) : t('tie', {players: names});
    return;
  }

  const answered = quiz.answer !== null;
  currentPlayer.textContent = t('turn', {player: playerName(quiz.turn)});
  progress.textContent = t('progress', {
    current: numberFormat.format(quiz.turn + 1),
    total: numberFormat.format(quiz.questions.length)
  });
  questionHeading.textContent = localized(question.prompt, language);
  answers.forEach((button, index) => {
    button.textContent = localized(question.choices[index], language);
    button.setAttribute('aria-disabled', String(answered));
    button.tabIndex = answered ? -1 : 0;
    button.classList.toggle('is-correct', answered && index === question.correct);
    button.classList.toggle('is-incorrect', index === quiz.answer && index !== question.correct);
  });
  let message = '';
  if (answered && quiz.answer === question.correct) message = t('correct');
  else if (answered) message = t('incorrect', {answer: localized(question.choices[question.correct], language)});
  feedback.textContent = message;
  nextTurn.hidden = !answered;
  nextTurn.textContent = quiz.turn + 1 === quiz.questions.length ? t('showResults') : t('nextTurn');
}

document.getElementById('quiz-setup').addEventListener('submit', event => {
  event.preventDefault();
  const count = Number(playerCount.value);
  quiz = {
    questions: selectQuestions(questionSets[ageGroup.value], count),
    points: Array(count).fill(0),
    turn: 0,
    answer: null
  };
  scoreList.replaceChildren(...quiz.points.map(() => document.createElement('li')));
  render();
  questionHeading.focus();
});

answers.forEach((button, index) => {
  button.addEventListener('click', () => {
    if (!quiz || quiz.answer !== null) return;
    const question = quiz.questions[quiz.turn];
    if (!question) return;
    quiz.answer = index;
    if (index === question.correct) quiz.points[quiz.turn]++;
    render();
  });
});

nextTurn.addEventListener('click', () => {
  if (!quiz || quiz.answer === null) return;
  quiz.turn++;
  quiz.answer = null;
  render();
  if (quiz.turn === quiz.questions.length) document.getElementById('results-title').focus();
  else questionHeading.focus();
});

document.getElementById('restart').addEventListener('click', () => {
  quiz = null;
  render();
  document.getElementById('setup-title').focus();
});

const design = initDesign();
initPage({labels, onLanguageChange(nextLanguage, translate) {
  design(translate);
  language = nextLanguage;
  t = translate;
  numberFormat = new Intl.NumberFormat(language === 'ar' ? 'ar-u-nu-arab' : 'de');
  document.title = localized(game.name, language);
  document.getElementById('game-name').textContent = document.title;
  document.querySelector('meta[name="description"]').content = localized(game.description, language);
  render();
}});
