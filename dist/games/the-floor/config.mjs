// Shared catalog metadata and deck-selection rules for client and Worker.
export const categories = [
  {
    "id": "flags",
    "label": [
      "أعلام العالم",
      "Flaggen der Welt"
    ],
    "promptLabel": [
      "علم للتعرّف عليه",
      "Zu erratende Flagge"
    ],
    "subcategories": [
      {
        "id": "europe",
        "label": [
          "أوروبا",
          "Europa"
        ]
      },
      {
        "id": "asia",
        "label": [
          "آسيا",
          "Asien"
        ]
      },
      {
        "id": "africa",
        "label": [
          "أفريقيا",
          "Afrika"
        ]
      },
      {
        "id": "americas",
        "label": [
          "الأمريكتان",
          "Amerika"
        ]
      },
      {
        "id": "oceania",
        "label": [
          "أوقيانوسيا",
          "Ozeanien"
        ]
      }
    ]
  },
  {
    "id": "maps",
    "label": [
      "خرائط الدول",
      "Länderkarten"
    ],
    "promptLabel": [
      "خريطة للتعرّف عليها",
      "Zu erratende Karte"
    ],
    "subcategories": [
      {
        "id": "europe",
        "label": [
          "أوروبا",
          "Europa"
        ]
      },
      {
        "id": "asia-oceania",
        "label": [
          "آسيا وأوقيانوسيا",
          "Asien & Ozeanien"
        ]
      },
      {
        "id": "africa",
        "label": [
          "أفريقيا",
          "Afrika"
        ]
      },
      {
        "id": "americas",
        "label": [
          "الأمريكتان",
          "Amerika"
        ]
      }
    ]
  },
  {
    "id": "brands",
    "label": [
      "علامات تجارية",
      "Marken"
    ],
    "promptLabel": [
      "شعار للتعرّف عليه",
      "Zu erratendes Logo"
    ],
    "subcategories": [
      {
        "id": "cars",
        "label": [
          "سيارات",
          "Autos"
        ]
      },
      {
        "id": "tech",
        "label": [
          "تقنية وتطبيقات",
          "Technik & Apps"
        ]
      },
      {
        "id": "fashion",
        "label": [
          "أزياء ورياضة",
          "Mode & Sport"
        ]
      },
      {
        "id": "everyday",
        "label": [
          "طعام ويوميات",
          "Essen & Alltag"
        ]
      }
    ]
  },
  {
    "id": "landmarks",
    "label": [
      "معالم شهيرة",
      "Wahrzeichen"
    ],
    "promptLabel": [
      "معلم للتعرّف عليه",
      "Zu erratendes Wahrzeichen"
    ],
    "subcategories": [
      {
        "id": "europe",
        "label": [
          "أوروبا",
          "Europa"
        ]
      },
      {
        "id": "mena",
        "label": [
          "الشرق الأوسط وأفريقيا",
          "Naher Osten & Afrika"
        ]
      },
      {
        "id": "asia-oceania",
        "label": [
          "آسيا وأوقيانوسيا",
          "Asien & Ozeanien"
        ]
      },
      {
        "id": "americas",
        "label": [
          "الأمريكتان",
          "Amerika"
        ]
      }
    ]
  },
  {
    "id": "symbols",
    "label": [
      "رموز وإشارات",
      "Symbole & Zeichen"
    ],
    "promptLabel": [
      "رمز للتعرّف عليه",
      "Zu erratendes Symbol"
    ],
    "subcategories": [
      {
        "id": "traffic",
        "label": [
          "إشارات المرور",
          "Verkehrszeichen"
        ]
      },
      {
        "id": "currencies",
        "label": [
          "عملات العالم",
          "Währungen"
        ]
      },
      {
        "id": "science",
        "label": [
          "علوم وتحذيرات",
          "Wissenschaft & Gefahr"
        ]
      },
      {
        "id": "culture",
        "label": [
          "موسيقى وثقافة",
          "Musik & Kultur"
        ]
      }
    ]
  }
];

export const difficulties = [
  {
    "id": "all",
    "label": [
      "كل المستويات",
      "Alle Stufen"
    ],
    "short": [
      "الكل",
      "Alle"
    ]
  },
  {
    "id": 1,
    "label": [
      "المستوى ١ · سهل جداً",
      "Stufe 1 · Sehr leicht"
    ],
    "short": [
      "١",
      "1"
    ]
  },
  {
    "id": 2,
    "label": [
      "المستوى ٢ · سهل",
      "Stufe 2 · Leicht"
    ],
    "short": [
      "٢",
      "2"
    ]
  },
  {
    "id": 3,
    "label": [
      "المستوى ٣ · متوسط",
      "Stufe 3 · Mittel"
    ],
    "short": [
      "٣",
      "3"
    ]
  },
  {
    "id": 4,
    "label": [
      "المستوى ٤ · صعب",
      "Stufe 4 · Schwer"
    ],
    "short": [
      "٤",
      "4"
    ]
  },
  {
    "id": 5,
    "label": [
      "المستوى ٥ · خبير",
      "Stufe 5 · Experte"
    ],
    "short": [
      "٥",
      "5"
    ]
  }
];

export const allDifficultyLevels = [1, 2, 3, 4, 5];

export const defaultTopic = {
  category: 'flags',
  subcategories: categories[0].subcategories.map(s => s.id),
  difficulties: [2]
};

// Compact per-card metadata aligned by index with deck.mjs: [category, subcategory, minLevel, maxLevel]
export const cardMeta = [
  ["flags", "europe", 1, 2],
  ["flags", "europe", 1, 2],
  ["flags", "europe", 1, 2],
  ["flags", "europe", 1, 2],
  ["flags", "europe", 1, 2],
  ["flags", "europe", 1, 2],
  ["flags", "europe", 1, 2],
  ["flags", "europe", 1, 3],
  ["flags", "europe", 1, 3],
  ["flags", "europe", 1, 3],
  ["flags", "europe", 1, 3],
  ["flags", "europe", 2, 3],
  ["flags", "europe", 2, 3],
  ["flags", "europe", 2, 3],
  ["flags", "europe", 2, 4],
  ["flags", "europe", 2, 4],
  ["flags", "europe", 2, 4],
  ["flags", "europe", 2, 4],
  ["flags", "europe", 2, 4],
  ["flags", "europe", 3, 4],
  ["flags", "europe", 3, 5],
  ["flags", "europe", 3, 5],
  ["flags", "europe", 3, 5],
  ["flags", "europe", 3, 5],
  ["flags", "europe", 3, 5],
  ["flags", "europe", 4, 5],
  ["flags", "europe", 4, 5],
  ["flags", "europe", 4, 5],
  ["flags", "europe", 4, 5],
  ["flags", "europe", 4, 5],
  ["flags", "europe", 4, 5],
  ["flags", "europe", 5, 5],
  ["flags", "asia", 1, 2],
  ["flags", "asia", 1, 2],
  ["flags", "asia", 1, 2],
  ["flags", "asia", 1, 2],
  ["flags", "asia", 1, 2],
  ["flags", "asia", 1, 2],
  ["flags", "asia", 1, 3],
  ["flags", "asia", 1, 3],
  ["flags", "asia", 1, 3],
  ["flags", "asia", 1, 3],
  ["flags", "asia", 2, 4],
  ["flags", "asia", 2, 4],
  ["flags", "asia", 2, 4],
  ["flags", "asia", 2, 4],
  ["flags", "asia", 2, 4],
  ["flags", "asia", 2, 4],
  ["flags", "asia", 3, 5],
  ["flags", "asia", 3, 5],
  ["flags", "asia", 3, 5],
  ["flags", "asia", 3, 5],
  ["flags", "asia", 3, 5],
  ["flags", "asia", 3, 5],
  ["flags", "asia", 4, 5],
  ["flags", "asia", 4, 5],
  ["flags", "asia", 4, 5],
  ["flags", "asia", 4, 5],
  ["flags", "asia", 4, 5],
  ["flags", "asia", 5, 5],
  ["flags", "africa", 1, 2],
  ["flags", "africa", 1, 2],
  ["flags", "africa", 1, 2],
  ["flags", "africa", 1, 2],
  ["flags", "africa", 1, 2],
  ["flags", "africa", 1, 3],
  ["flags", "africa", 1, 3],
  ["flags", "africa", 1, 3],
  ["flags", "africa", 2, 4],
  ["flags", "africa", 2, 4],
  ["flags", "africa", 2, 4],
  ["flags", "africa", 2, 4],
  ["flags", "africa", 2, 4],
  ["flags", "africa", 2, 4],
  ["flags", "africa", 3, 5],
  ["flags", "africa", 3, 5],
  ["flags", "africa", 3, 5],
  ["flags", "africa", 3, 5],
  ["flags", "africa", 4, 5],
  ["flags", "africa", 4, 5],
  ["flags", "africa", 4, 5],
  ["flags", "africa", 4, 5],
  ["flags", "africa", 4, 5],
  ["flags", "africa", 4, 5],
  ["flags", "americas", 1, 2],
  ["flags", "americas", 1, 2],
  ["flags", "americas", 1, 2],
  ["flags", "americas", 1, 2],
  ["flags", "americas", 1, 2],
  ["flags", "americas", 1, 3],
  ["flags", "americas", 1, 3],
  ["flags", "americas", 1, 3],
  ["flags", "americas", 2, 4],
  ["flags", "americas", 2, 4],
  ["flags", "americas", 2, 4],
  ["flags", "americas", 2, 4],
  ["flags", "americas", 2, 4],
  ["flags", "americas", 3, 5],
  ["flags", "americas", 3, 5],
  ["flags", "americas", 3, 5],
  ["flags", "americas", 3, 5],
  ["flags", "americas", 3, 5],
  ["flags", "americas", 4, 5],
  ["flags", "americas", 4, 5],
  ["flags", "americas", 4, 5],
  ["flags", "americas", 4, 5],
  ["flags", "americas", 5, 5],
  ["flags", "oceania", 1, 2],
  ["flags", "oceania", 1, 2],
  ["flags", "oceania", 1, 3],
  ["flags", "oceania", 1, 3],
  ["flags", "oceania", 1, 3],
  ["flags", "oceania", 2, 4],
  ["flags", "oceania", 2, 4],
  ["flags", "oceania", 3, 5],
  ["flags", "oceania", 3, 5],
  ["flags", "oceania", 3, 5],
  ["flags", "oceania", 4, 5],
  ["flags", "oceania", 4, 5],
  ["flags", "oceania", 4, 5],
  ["flags", "oceania", 5, 5],
  ["maps", "europe", 1, 2],
  ["maps", "europe", 1, 2],
  ["maps", "europe", 1, 2],
  ["maps", "europe", 1, 2],
  ["maps", "europe", 1, 2],
  ["maps", "europe", 1, 3],
  ["maps", "europe", 1, 3],
  ["maps", "europe", 1, 3],
  ["maps", "europe", 1, 3],
  ["maps", "europe", 1, 3],
  ["maps", "europe", 2, 4],
  ["maps", "europe", 2, 4],
  ["maps", "europe", 2, 4],
  ["maps", "europe", 2, 4],
  ["maps", "europe", 2, 4],
  ["maps", "europe", 2, 4],
  ["maps", "europe", 2, 4],
  ["maps", "europe", 3, 5],
  ["maps", "europe", 3, 5],
  ["maps", "europe", 3, 5],
  ["maps", "europe", 3, 5],
  ["maps", "europe", 3, 5],
  ["maps", "europe", 4, 5],
  ["maps", "europe", 4, 5],
  ["maps", "europe", 4, 5],
  ["maps", "europe", 4, 5],
  ["maps", "europe", 4, 5],
  ["maps", "asia-oceania", 1, 2],
  ["maps", "asia-oceania", 1, 2],
  ["maps", "asia-oceania", 1, 2],
  ["maps", "asia-oceania", 1, 2],
  ["maps", "asia-oceania", 1, 2],
  ["maps", "asia-oceania", 1, 2],
  ["maps", "asia-oceania", 1, 3],
  ["maps", "asia-oceania", 1, 3],
  ["maps", "asia-oceania", 2, 4],
  ["maps", "asia-oceania", 2, 4],
  ["maps", "asia-oceania", 2, 4],
  ["maps", "asia-oceania", 2, 4],
  ["maps", "asia-oceania", 2, 4],
  ["maps", "asia-oceania", 2, 4],
  ["maps", "asia-oceania", 2, 4],
  ["maps", "asia-oceania", 3, 5],
  ["maps", "asia-oceania", 3, 5],
  ["maps", "asia-oceania", 3, 5],
  ["maps", "asia-oceania", 3, 5],
  ["maps", "asia-oceania", 3, 5],
  ["maps", "asia-oceania", 4, 5],
  ["maps", "asia-oceania", 4, 5],
  ["maps", "asia-oceania", 4, 5],
  ["maps", "asia-oceania", 4, 5],
  ["maps", "asia-oceania", 4, 5],
  ["maps", "asia-oceania", 5, 5],
  ["maps", "africa", 1, 2],
  ["maps", "africa", 1, 2],
  ["maps", "africa", 1, 2],
  ["maps", "africa", 1, 2],
  ["maps", "africa", 1, 3],
  ["maps", "africa", 1, 3],
  ["maps", "africa", 1, 3],
  ["maps", "africa", 2, 4],
  ["maps", "africa", 2, 4],
  ["maps", "africa", 2, 4],
  ["maps", "africa", 2, 4],
  ["maps", "africa", 2, 4],
  ["maps", "africa", 3, 5],
  ["maps", "africa", 3, 5],
  ["maps", "africa", 3, 5],
  ["maps", "africa", 3, 5],
  ["maps", "africa", 4, 5],
  ["maps", "africa", 4, 5],
  ["maps", "africa", 4, 5],
  ["maps", "africa", 4, 5],
  ["maps", "africa", 4, 5],
  ["maps", "americas", 1, 2],
  ["maps", "americas", 1, 2],
  ["maps", "americas", 1, 2],
  ["maps", "americas", 1, 2],
  ["maps", "americas", 1, 2],
  ["maps", "americas", 1, 3],
  ["maps", "americas", 1, 3],
  ["maps", "americas", 1, 3],
  ["maps", "americas", 2, 4],
  ["maps", "americas", 2, 4],
  ["maps", "americas", 2, 4],
  ["maps", "americas", 2, 4],
  ["maps", "americas", 3, 5],
  ["maps", "americas", 3, 5],
  ["maps", "americas", 3, 5],
  ["maps", "americas", 3, 5],
  ["maps", "americas", 4, 5],
  ["maps", "americas", 4, 5],
  ["maps", "americas", 4, 5],
  ["maps", "americas", 4, 5],
  ["maps", "americas", 5, 5],
  ["brands", "cars", 1, 2],
  ["brands", "cars", 1, 2],
  ["brands", "cars", 1, 2],
  ["brands", "cars", 1, 2],
  ["brands", "cars", 1, 2],
  ["brands", "cars", 1, 2],
  ["brands", "cars", 1, 3],
  ["brands", "cars", 1, 3],
  ["brands", "cars", 1, 3],
  ["brands", "cars", 2, 4],
  ["brands", "cars", 2, 4],
  ["brands", "cars", 2, 4],
  ["brands", "cars", 2, 4],
  ["brands", "cars", 2, 4],
  ["brands", "cars", 2, 4],
  ["brands", "cars", 3, 5],
  ["brands", "cars", 3, 5],
  ["brands", "cars", 3, 5],
  ["brands", "cars", 3, 5],
  ["brands", "cars", 3, 5],
  ["brands", "cars", 4, 5],
  ["brands", "cars", 4, 5],
  ["brands", "cars", 4, 5],
  ["brands", "cars", 4, 5],
  ["brands", "cars", 4, 5],
  ["brands", "tech", 1, 2],
  ["brands", "tech", 1, 2],
  ["brands", "tech", 1, 2],
  ["brands", "tech", 1, 2],
  ["brands", "tech", 1, 2],
  ["brands", "tech", 1, 2],
  ["brands", "tech", 1, 3],
  ["brands", "tech", 1, 3],
  ["brands", "tech", 1, 3],
  ["brands", "tech", 1, 3],
  ["brands", "tech", 1, 3],
  ["brands", "tech", 2, 4],
  ["brands", "tech", 2, 4],
  ["brands", "tech", 2, 4],
  ["brands", "tech", 2, 4],
  ["brands", "tech", 2, 4],
  ["brands", "tech", 2, 4],
  ["brands", "tech", 2, 4],
  ["brands", "tech", 3, 5],
  ["brands", "tech", 3, 5],
  ["brands", "tech", 3, 5],
  ["brands", "tech", 3, 5],
  ["brands", "tech", 3, 5],
  ["brands", "tech", 3, 5],
  ["brands", "tech", 3, 5],
  ["brands", "tech", 4, 5],
  ["brands", "tech", 4, 5],
  ["brands", "tech", 4, 5],
  ["brands", "tech", 4, 5],
  ["brands", "tech", 4, 5],
  ["brands", "tech", 4, 5],
  ["brands", "tech", 4, 5],
  ["brands", "tech", 4, 5],
  ["brands", "tech", 4, 5],
  ["brands", "fashion", 1, 2],
  ["brands", "fashion", 1, 2],
  ["brands", "fashion", 1, 2],
  ["brands", "fashion", 1, 2],
  ["brands", "fashion", 1, 2],
  ["brands", "fashion", 1, 3],
  ["brands", "fashion", 1, 3],
  ["brands", "fashion", 1, 3],
  ["brands", "fashion", 2, 4],
  ["brands", "fashion", 2, 4],
  ["brands", "fashion", 2, 4],
  ["brands", "fashion", 2, 4],
  ["brands", "fashion", 2, 4],
  ["brands", "fashion", 2, 4],
  ["brands", "fashion", 3, 5],
  ["brands", "fashion", 3, 5],
  ["brands", "fashion", 3, 5],
  ["brands", "fashion", 3, 5],
  ["brands", "fashion", 4, 5],
  ["brands", "fashion", 4, 5],
  ["brands", "everyday", 1, 2],
  ["brands", "everyday", 1, 2],
  ["brands", "everyday", 1, 2],
  ["brands", "everyday", 1, 2],
  ["brands", "everyday", 1, 2],
  ["brands", "everyday", 1, 2],
  ["brands", "everyday", 1, 3],
  ["brands", "everyday", 1, 3],
  ["brands", "everyday", 1, 3],
  ["brands", "everyday", 1, 3],
  ["brands", "everyday", 2, 4],
  ["brands", "everyday", 2, 4],
  ["brands", "everyday", 2, 4],
  ["brands", "everyday", 2, 4],
  ["brands", "everyday", 2, 4],
  ["brands", "everyday", 3, 5],
  ["brands", "everyday", 3, 5],
  ["brands", "everyday", 3, 5],
  ["brands", "everyday", 3, 5],
  ["brands", "everyday", 3, 5],
  ["brands", "everyday", 4, 5],
  ["brands", "everyday", 4, 5],
  ["brands", "everyday", 4, 5],
  ["brands", "everyday", 4, 5],
  ["landmarks", "europe", 1, 2],
  ["landmarks", "europe", 1, 2],
  ["landmarks", "europe", 1, 2],
  ["landmarks", "europe", 1, 2],
  ["landmarks", "europe", 1, 3],
  ["landmarks", "europe", 1, 3],
  ["landmarks", "europe", 2, 4],
  ["landmarks", "europe", 2, 4],
  ["landmarks", "europe", 2, 4],
  ["landmarks", "europe", 3, 5],
  ["landmarks", "europe", 3, 5],
  ["landmarks", "europe", 3, 5],
  ["landmarks", "europe", 4, 5],
  ["landmarks", "europe", 4, 5],
  ["landmarks", "mena", 1, 2],
  ["landmarks", "mena", 1, 2],
  ["landmarks", "mena", 1, 2],
  ["landmarks", "mena", 1, 3],
  ["landmarks", "mena", 1, 3],
  ["landmarks", "mena", 2, 4],
  ["landmarks", "mena", 2, 4],
  ["landmarks", "mena", 3, 5],
  ["landmarks", "mena", 3, 5],
  ["landmarks", "mena", 3, 5],
  ["landmarks", "mena", 4, 5],
  ["landmarks", "mena", 4, 5],
  ["landmarks", "asia-oceania", 1, 2],
  ["landmarks", "asia-oceania", 1, 2],
  ["landmarks", "asia-oceania", 1, 2],
  ["landmarks", "asia-oceania", 1, 3],
  ["landmarks", "asia-oceania", 1, 3],
  ["landmarks", "asia-oceania", 2, 4],
  ["landmarks", "asia-oceania", 2, 4],
  ["landmarks", "asia-oceania", 3, 5],
  ["landmarks", "asia-oceania", 3, 5],
  ["landmarks", "asia-oceania", 4, 5],
  ["landmarks", "asia-oceania", 4, 5],
  ["landmarks", "americas", 1, 2],
  ["landmarks", "americas", 1, 2],
  ["landmarks", "americas", 1, 2],
  ["landmarks", "americas", 1, 3],
  ["landmarks", "americas", 1, 3],
  ["landmarks", "americas", 2, 4],
  ["landmarks", "americas", 2, 4],
  ["landmarks", "americas", 3, 5],
  ["landmarks", "americas", 3, 5],
  ["landmarks", "americas", 4, 5],
  ["landmarks", "americas", 4, 5],
  ["symbols", "traffic", 1, 2],
  ["symbols", "traffic", 1, 2],
  ["symbols", "traffic", 1, 2],
  ["symbols", "traffic", 1, 2],
  ["symbols", "traffic", 1, 3],
  ["symbols", "traffic", 1, 3],
  ["symbols", "traffic", 1, 3],
  ["symbols", "traffic", 2, 4],
  ["symbols", "traffic", 2, 4],
  ["symbols", "traffic", 2, 4],
  ["symbols", "traffic", 2, 4],
  ["symbols", "traffic", 3, 5],
  ["symbols", "traffic", 3, 5],
  ["symbols", "traffic", 3, 5],
  ["symbols", "traffic", 4, 5],
  ["symbols", "traffic", 4, 5],
  ["symbols", "currencies", 1, 2],
  ["symbols", "currencies", 1, 2],
  ["symbols", "currencies", 1, 2],
  ["symbols", "currencies", 1, 2],
  ["symbols", "currencies", 1, 3],
  ["symbols", "currencies", 1, 3],
  ["symbols", "currencies", 1, 3],
  ["symbols", "currencies", 2, 4],
  ["symbols", "currencies", 2, 4],
  ["symbols", "currencies", 2, 4],
  ["symbols", "currencies", 3, 5],
  ["symbols", "currencies", 3, 5],
  ["symbols", "currencies", 3, 5],
  ["symbols", "currencies", 3, 5],
  ["symbols", "currencies", 4, 5],
  ["symbols", "currencies", 4, 5],
  ["symbols", "currencies", 4, 5],
  ["symbols", "currencies", 4, 5],
  ["symbols", "currencies", 4, 5],
  ["symbols", "science", 1, 2],
  ["symbols", "science", 1, 2],
  ["symbols", "science", 1, 2],
  ["symbols", "science", 1, 2],
  ["symbols", "science", 1, 2],
  ["symbols", "science", 1, 3],
  ["symbols", "science", 1, 3],
  ["symbols", "science", 2, 4],
  ["symbols", "science", 2, 4],
  ["symbols", "science", 2, 4],
  ["symbols", "science", 2, 4],
  ["symbols", "science", 2, 4],
  ["symbols", "science", 3, 5],
  ["symbols", "science", 3, 5],
  ["symbols", "science", 3, 5],
  ["symbols", "science", 4, 5],
  ["symbols", "science", 4, 5],
  ["symbols", "culture", 1, 2],
  ["symbols", "culture", 1, 2],
  ["symbols", "culture", 1, 2],
  ["symbols", "culture", 1, 2],
  ["symbols", "culture", 1, 2],
  ["symbols", "culture", 1, 3],
  ["symbols", "culture", 1, 3],
  ["symbols", "culture", 1, 3],
  ["symbols", "culture", 2, 4],
  ["symbols", "culture", 2, 4],
  ["symbols", "culture", 2, 4],
  ["symbols", "culture", 2, 4],
  ["symbols", "culture", 3, 5],
  ["symbols", "culture", 3, 5],
  ["symbols", "culture", 3, 5],
  ["symbols", "culture", 4, 5],
  ["symbols", "culture", 4, 5],
  ["symbols", "culture", 4, 5]
];

export const cardCount = cardMeta.length;

export function findCategory(id) {
  return categories.find(c => c.id === id) ?? null;
}

export function normalizeTopic(input) {
  if (input == null) {
    return {
      category: defaultTopic.category,
      subcategories: [...defaultTopic.subcategories],
      difficulties: [...defaultTopic.difficulties]
    };
  }
  if (typeof input !== 'object') return null;
  const cat = findCategory(input.category);
  if (!cat) return null;
  const validSubs = new Set(cat.subcategories.map(s => s.id));
  if (!Array.isArray(input.subcategories) || input.subcategories.length === 0) return null;
  const seen = new Set();
  const subcategories = [];
  for (const sub of input.subcategories) {
    if (typeof sub !== 'string' || !validSubs.has(sub)) return null;
    if (!seen.has(sub)) { seen.add(sub); subcategories.push(sub); }
  }
  let levels;
  if (input.difficulties !== undefined) {
    if (!Array.isArray(input.difficulties) || input.difficulties.length === 0) return null;
    const seenLevels = new Set();
    for (const lv of input.difficulties) {
      if (!Number.isInteger(lv) || lv < 1 || lv > 5) return null;
      seenLevels.add(lv);
    }
    levels = [...seenLevels].sort((a, b) => a - b);
  } else if (input.difficulty === 'all') {
    levels = [...allDifficultyLevels];
  } else if (Number.isInteger(input.difficulty) && input.difficulty >= 1 && input.difficulty <= 5) {
    levels = [input.difficulty];
  } else {
    return null;
  }
  return {category: cat.id, subcategories, difficulties: levels};
}

export function selectDeckIndices(topic) {
  const normalized = normalizeTopic(topic);
  if (!normalized) return [];
  const subs = new Set(normalized.subcategories);
  const levels = normalized.difficulties;
  const indices = [];
  for (let i = 0; i < cardMeta.length; i++) {
    const [cat, sub, minL, maxL] = cardMeta[i];
    if (cat !== normalized.category || !subs.has(sub)) continue;
    if (levels.some(lv => lv >= minL && lv <= maxL)) indices.push(i);
  }
  return indices;
}
