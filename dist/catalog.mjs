// Add games here, in the order they should appear on the home page.
// Temporary navigation placeholders use the placeholder category and description.
// Text fields reference Arabic/German translation keys in strings.mjs.
// Each id maps to games/<id>/index.html. See SPEC.md for the full convention.
export const games = [
  {
    id: 'codenames',
    name: 'brand',
    category: 'wordGame',
    description: 'codenamesDescription',
    playLabel: 'playCodenames',
    artwork: 'codenames',
    details: [
      {label: 'fourTeams', icon: 'teams'},
      {label: 'fiveBoards', icon: 'grid'},
      {label: 'gameLanguages'}
    ]
  },
  {
    id: 'memory',
    name: 'memoryName',
    category: 'placeholder',
    description: 'placeholderDescription',
    playLabel: 'openPlaceholder'
  },
  {
    id: 'quiz',
    name: 'quizName',
    category: 'placeholder',
    description: 'placeholderDescription',
    playLabel: 'openPlaceholder'
  },
  {
    id: 'tic-tac-toe',
    name: 'ticTacToeName',
    category: 'placeholder',
    description: 'placeholderDescription',
    playLabel: 'openPlaceholder'
  }
];
