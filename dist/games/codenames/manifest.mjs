export default {
  id: "codenames",
  name: ["الأسماء الحركية","Codenames"],
  category: ["لعبة كلمات جماعية","Wortspiel für Teams"],
  description: ["تلميح واحد يربط كلمات كثيرة. تنافسوا في أربعة فرق، اكتشفوا كلماتكم، واحذروا الفخّ.","Ein Hinweis verbindet viele Wörter. Findet in vier Teams eure Begriffe und nehmt euch vor der Falle in Acht."],
  playLabel: ["العب الأسماء الحركية","Codenames spielen"],
  artwork: new URL('./cover.svg', import.meta.url).href,
  details: [
    {"label":["4 فرق","4 Teams"],"icon":"teams"},
    {"label":["5 لوحات","5 Spielbretter"],"icon":"grid"},
    {"label":["العربية والألمانية","Arabisch & Deutsch"]}
  ]
};
