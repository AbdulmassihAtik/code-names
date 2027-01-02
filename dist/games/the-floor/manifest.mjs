export default {
  id: 'the-floor',
  name: ['ذا فلور', 'The Floor'],
  category: ['نسخة تجريبية · مواجهة الصور', 'Beta · Bilderduell'],
  description: ['لاعبان، فئات وصعوبات متعددة، وسباق مع الوقت. شاشة عرض منفصلة وتحكّم للمقدّم.', 'Zwei Spieler, wählbare Kategorien und Schwierigkeitsstufen im Wettlauf gegen die Zeit. Mit eigener Präsentation und Spielleitung.'],
  playLabel: ['فتح لوحة التحكّم', 'Spielleitung öffnen'],
  details: [{label: ['لاعبان ومقدّم', '2 Spieler + Spielleitung'], icon: 'teams'}],
  artwork: new URL('./cover.svg', import.meta.url).href
};
