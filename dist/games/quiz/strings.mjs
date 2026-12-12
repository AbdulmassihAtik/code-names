export const labels = {
  setupTitle: ['إعداد الجولة', 'Runde vorbereiten'],
  instructions: ['مرّروا الجهاز بعد كل سؤال. لكل لاعب سؤال واحد ونقطة واحدة للإجابة الصحيحة.', 'Gebt das Gerät nach jeder Frage weiter. Pro Person gibt es eine Frage und für eine richtige Antwort einen Punkt.'],
  playerCount: ['عدد اللاعبين', 'Personen'],
  two: ['٢', '2'],
  three: ['٣', '3'],
  four: ['٤', '4'],
  ageGroup: ['الفئة العمرية', 'Altersgruppe'],
  age7: ['٧–٩ سنوات', '7–9 Jahre'],
  age10: ['١٠–١٢ سنة', '10–12 Jahre'],
  age13: ['١٣–١٥ سنة', '13–15 Jahre'],
  age16: ['١٦–٢١ سنة', '16–21 Jahre'],
  startQuiz: ['ابدأ الجولة', 'Runde starten'],
  player: ['اللاعب {number}', 'Person {number}'],
  turn: ['دور {player}', '{player} ist dran'],
  progress: ['السؤال {current} من {total}', 'Frage {current} von {total}'],
  correct: ['إجابة صحيحة! حصلت على نقطة.', 'Richtig! Du bekommst einen Punkt.'],
  incorrect: ['الإجابة الصحيحة هي {answer}.', 'Die richtige Antwort lautet „{answer}“.'],
  nextTurn: ['اللاعب التالي', 'Nächste Person'],
  showResults: ['اعرض النتيجة', 'Ergebnis anzeigen'],
  resultsTitle: ['انتهت الجولة', 'Runde beendet'],
  winner: ['الفائز هو {player}.', '{player} gewinnt.'],
  tie: ['تعادل بين {players}.', 'Unentschieden zwischen {players}.'],
  restartQuiz: ['جولة جديدة', 'Neue Runde'],
  scoresTitle: ['النقاط', 'Punktestand'],
  score: ['{player} · {points}', '{player} · {points}']
};

export const questionSets = {
  '7-9': [
    {
      prompt: ['كم ضلعًا للمثلث؟', 'Wie viele Seiten hat ein Dreieck?'],
      choices: [['ثلاثة', 'Drei'], ['أربعة', 'Vier'], ['خمسة', 'Fünf']],
      correct: 0
    },
    {
      prompt: ['أيّ حيوان يصنع العسل؟', 'Welches Tier stellt Honig her?'],
      choices: [['الفراشة', 'Schmetterling'], ['النحلة', 'Biene'], ['الضفدع', 'Frosch']],
      correct: 1
    },
    {
      prompt: ['ما الفصل الذي يأتي بعد الصيف؟', 'Welche Jahreszeit kommt nach dem Sommer?'],
      choices: [['الشتاء', 'Winter'], ['الربيع', 'Frühling'], ['الخريف', 'Herbst']],
      correct: 2
    },
    {
      prompt: ['أيّ جزء من الجسم نستخدمه للشم؟', 'Mit welchem Körperteil riechen wir?'],
      choices: [['الأنف', 'Nase'], ['الأذن', 'Ohr'], ['اليد', 'Hand']],
      correct: 0
    }
  ],
  '10-12': [
    {
      prompt: ['كم دقيقة في ساعتين ونصف؟', 'Wie viele Minuten sind zweieinhalb Stunden?'],
      choices: [['١٢٠', '120'], ['١٥٠', '150'], ['١٨٠', '180']],
      correct: 1
    },
    {
      prompt: ['أيّ كوكب هو الأقرب إلى الشمس؟', 'Welcher Planet ist der Sonne am nächsten?'],
      choices: [['المريخ', 'Mars'], ['الزهرة', 'Venus'], ['عطارد', 'Merkur']],
      correct: 2
    },
    {
      prompt: ['في أيّ قارة تقع البرازيل؟', 'Auf welchem Kontinent liegt Brasilien?'],
      choices: [['أمريكا الجنوبية', 'Südamerika'], ['أفريقيا', 'Afrika'], ['آسيا', 'Asien']],
      correct: 0
    },
    {
      prompt: ['أيّ عضو يضخ الدم إلى أنحاء الجسم؟', 'Welches Organ pumpt Blut durch den Körper?'],
      choices: [['الرئة', 'Lunge'], ['القلب', 'Herz'], ['المعدة', 'Magen']],
      correct: 1
    }
  ],
  '13-15': [
    {
      prompt: ['إذا كان ثلاثة أمثال عدد زائد أربعة يساوي ١٩، فما العدد؟', 'Welche Zahl ergibt verdreifacht plus vier genau 19?'],
      choices: [['٤', '4'], ['٦', '6'], ['٥', '5']],
      correct: 2
    },
    {
      prompt: ['أيّ غاز تمتصّه النباتات خلال البناء الضوئي؟', 'Welches Gas nehmen Pflanzen bei der Fotosynthese auf?'],
      choices: [['ثاني أكسيد الكربون', 'Kohlenstoffdioxid'], ['الأكسجين', 'Sauerstoff'], ['الهيليوم', 'Helium']],
      correct: 0
    },
    {
      prompt: ['بأيّ وحدة نقيس التيار الكهربائي؟', 'In welcher Einheit wird die elektrische Stromstärke gemessen?'],
      choices: [['فولت', 'Volt'], ['أمبير', 'Ampere'], ['واط', 'Watt']],
      correct: 1
    },
    {
      prompt: ['يبلغ سعر سلعة ٨٠ يورو. كم يصبح سعرها بعد خصم ٢٥ بالمئة؟', 'Ein Artikel kostet 80 Euro. Wie viel kostet er nach 25 Prozent Rabatt?'],
      choices: [['٥٥ يورو', '55 Euro'], ['٦٥ يورو', '65 Euro'], ['٦٠ يورو', '60 Euro']],
      correct: 2
    }
  ],
  '16-21': [
    {
      prompt: ['زاد سعر بنسبة ٢٠ بالمئة ثم انخفض بنسبة ٢٠ بالمئة من السعر الجديد. كيف تغيّر عن السعر الأصلي؟', 'Ein Preis steigt um 20 Prozent und sinkt danach um 20 Prozent des neuen Preises. Wie hat er sich gegenüber dem Ausgangspreis verändert?'],
      choices: [['انخفض بنسبة ٤ بالمئة', 'Er ist um 4 Prozent gesunken'], ['بقي كما كان', 'Er ist gleich geblieben'], ['ارتفع بنسبة ٤ بالمئة', 'Er ist um 4 Prozent gestiegen']],
      correct: 0
    },
    {
      prompt: ['أيّ مقياس يتأثّر عادةً بدرجة أقل بالقيم المتطرّفة في عيّنة: الوسيط أم المتوسط الحسابي؟', 'Welches Lagemaß ist bei einer Stichprobe typischerweise weniger anfällig für Ausreißer?'],
      choices: [['المتوسط الحسابي', 'Arithmetisches Mittel'], ['الوسيط', 'Median'], ['كلاهما يتأثّر بالقدر نفسه', 'Beide sind gleich anfällig']],
      correct: 1
    },
    {
      prompt: ['عند رمي قطعة نقد عادلة مرتين، ما احتمال ظهور الصورة مرة واحدة بالضبط؟', 'Eine faire Münze wird zweimal geworfen. Wie wahrscheinlich ist genau einmal Kopf?'],
      choices: [['٢٥ بالمئة', '25 Prozent'], ['٧٥ بالمئة', '75 Prozent'], ['٥٠ بالمئة', '50 Prozent']],
      correct: 2
    },
    {
      prompt: ['إذا كان العدد الذري للكربون ٦ والعدد الكتلي لأحد نظائره ١٤، فكم نيوترونًا في نواته؟', 'Kohlenstoff hat die Ordnungszahl 6. Wie viele Neutronen hat sein Isotop mit der Massenzahl 14?'],
      choices: [['٨', '8'], ['٦', '6'], ['١٤', '14']],
      correct: 0
    }
  ]
};
