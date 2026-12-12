export const ageGroups = ['7-9', '10-12', '13-15', '16-21'];

export const categories = {
  science: ['العلوم والطبيعة', 'Natur und Wissenschaft'],
  world: ['العالم من حولنا', 'Unsere Welt']
};

// Add a stable ID, category key, age group, and Arabic/German text pairs.
export const questions = [
  {
    id: 'sun', category: 'science', age: '7-9',
    prompt: ['ما اسم النجم الذي يضيء الأرض نهارًا؟', 'Wie heißt der Stern, der die Erde am Tag beleuchtet?'],
    answer: ['الشمس', 'Die Sonne']
  },
  {
    id: 'spider', category: 'science', age: '7-9',
    prompt: ['كم رجلًا للعنكبوت؟', 'Wie viele Beine hat eine Spinne?'],
    answer: ['ثمانٍ', 'Acht']
  },
  {
    id: 'mars', category: 'science', age: '10-12',
    prompt: ['ما الكوكب الملقّب بالكوكب الأحمر؟', 'Welcher Planet wird der Rote Planet genannt?'],
    answer: ['المريخ', 'Mars']
  },
  {
    id: 'ice', category: 'science', age: '10-12',
    prompt: ['عند كم درجة مئوية يتجمد الماء النقي عادةً؟', 'Bei wie viel Grad Celsius gefriert reines Wasser normalerweise?'],
    answer: ['صفر درجة مئوية', '0 °C']
  },
  {
    id: 'photosynthesis', category: 'science', age: '13-15',
    prompt: ['ما اسم العملية التي تستخدم فيها النباتات الضوء لصنع السكريات؟', 'Wie heißt der Vorgang, bei dem Pflanzen Licht nutzen, um Zucker herzustellen?'],
    answer: ['البناء الضوئي', 'Fotosynthese']
  },
  {
    id: 'carbon', category: 'science', age: '13-15',
    prompt: ['ما العنصر الكيميائي الذي رمزه C؟', 'Welches chemische Element hat das Symbol C?'],
    answer: ['الكربون', 'Kohlenstoff']
  },
  {
    id: 'voltage', category: 'science', age: '16-21',
    prompt: ['ما وحدة قياس فرق الجهد الكهربائي؟', 'In welcher Einheit wird die elektrische Spannung gemessen?'],
    answer: ['الفولت', 'Volt']
  },
  {
    id: 'mitochondria', category: 'science', age: '16-21',
    prompt: ['ما العضيات التي تنتج معظم جزيئات ATP في الخلية الحيوانية؟', 'Welche Organellen erzeugen den größten Teil des ATP in einer tierischen Zelle?'],
    answer: ['الميتوكوندريا', 'Mitochondrien']
  },
  {
    id: 'pyramid', category: 'world', age: '7-9',
    prompt: ['في أي بلد تقع أهرامات الجيزة؟', 'In welchem Land stehen die Pyramiden von Gizeh?'],
    answer: ['مصر', 'Ägypten']
  },
  {
    id: 'paris', category: 'world', age: '7-9',
    prompt: ['في أي مدينة يقع برج إيفل؟', 'In welcher Stadt steht der Eiffelturm?'],
    answer: ['باريس', 'Paris']
  },
  {
    id: 'pacific', category: 'world', age: '10-12',
    prompt: ['ما أكبر محيط على الأرض؟', 'Welcher Ozean ist der größte der Erde?'],
    answer: ['المحيط الهادئ', 'Der Pazifik']
  },
  {
    id: 'rome', category: 'world', age: '10-12',
    prompt: ['ما عاصمة إيطاليا؟', 'Wie heißt die Hauptstadt Italiens?'],
    answer: ['روما', 'Rom']
  },
  {
    id: 'danube', category: 'world', age: '13-15',
    prompt: ['ما النهر الذي يمر بمدينة فيينا ويصب في البحر الأسود؟', 'Welcher Fluss durchquert Wien und mündet ins Schwarze Meer?'],
    answer: ['الدانوب', 'Die Donau']
  },
  {
    id: 'andes', category: 'world', age: '13-15',
    prompt: ['ما السلسلة الجبلية الممتدة بمحاذاة الساحل الغربي لأمريكا الجنوبية؟', 'Welches Gebirge verläuft entlang der Westseite Südamerikas?'],
    answer: ['جبال الأنديز', 'Die Anden']
  },
  {
    id: 'suez', category: 'world', age: '16-21',
    prompt: ['ما القناة التي تصل البحر المتوسط بالبحر الأحمر؟', 'Welcher Kanal verbindet das Mittelmeer mit dem Roten Meer?'],
    answer: ['قناة السويس', 'Der Suezkanal']
  },
  {
    id: 'date-line', category: 'world', age: '16-21',
    prompt: ['قرب أي خط طول يمتد خط التاريخ الدولي بمعظمه؟', 'In der Nähe welchen Längengrads verläuft die internationale Datumsgrenze größtenteils?'],
    answer: ['خط طول 180 درجة', '180°']
  }
];
