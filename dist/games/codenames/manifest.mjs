export default {
  id: "codenames",
  name: ["الأسماء الحركية","Codenames"],
  category: ["لعبة كلمات جماعية","Wortspiel für Teams"],
  description: ["تلميح واحد يربط كلمات كثيرة. تنافسوا في فرق، اكتشفوا كلماتكم، واحذروا الفخّ.","Ein Hinweis verbindet viele Wörter. Findet als Team eure Begriffe und nehmt euch vor der Falle in Acht."],
  playLabel: ["العب الأسماء الحركية","Codenames spielen"],
  artwork: new URL('./cover.svg', import.meta.url).href,
  details: [
    {"label":["2–4 فرق","2–4 Teams"],"icon":"teams"},
    {"label":["لوحات مخصصة","Eigene Bretter"],"icon":"grid"},
    {"label":["العربية والألمانية","Arabisch & Deutsch"]}
  ]
};
