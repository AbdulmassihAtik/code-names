// Mark natural breaks for long compounds on handheld boards.
const germanBreaks = {
  Durchmesser:'Durch\u00admesser', Gleichgewicht:'Gleich\u00adgewicht', Anlegestelle:'Anlege\u00adstelle',
  Unterschrift:'Unter\u00adschrift', Waagschale:'Waag\u00adschale', Kurzbericht:'Kurz\u00adbericht',
  Briefmarke:'Brief\u00admarke', Bienenstock:'Bienen\u00adstock', Leuchtturm:'Leucht\u00adturm',
  Umlaufbahn:'Umlauf\u00adbahn', Reichweite:'Reich\u00adweite', Oberfläche:'Ober\u00adfläche',
  Handschuh:'Hand\u00adschuh', Fahrkarte:'Fahr\u00adkarte',
  Schmetterling:'Schmetter\u00adling', Überraschung:'Über\u00adraschung', Kühlschrank:'Kühl\u00adschrank',
  Haltestelle:'Halte\u00adstelle', Wasserfall:'Wasser\u00adfall', Schokolade:'Scho\u00adko\u00adlade',
  Blitzlicht:'Blitz\u00adlicht', Bildschirm:'Bild\u00adschirm', Mannschaft:'Mann\u00adschaft'
};
export const germanWord=word=>germanBreaks[word]??word;
