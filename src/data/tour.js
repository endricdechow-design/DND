// =====================================================================
//  App-Rundgang: kurze Bildergeschichte durch die App (für Leute, die
//  D&D kennen, aber die App noch nicht). Bilder liegen in public/tour/.
//  for: 'all' = alle, 'gm' = nur im Spielleiter-Rundgang
// =====================================================================
export const TOUR_STEPS = [
  {
    for: 'all',
    icon: '🐉',
    title: 'Willkommen in der Dungeon Lobby',
    points: [
      'Euer digitaler Spieltisch: Charakterbogen, Inventar, Karte und Regeln – alles am Handy.',
      'Gewürfelt wird weiter mit echten Würfeln am Tisch. Die App rechnet nur und merkt sich alles.',
      'Alles passiert live: Was der Spielleiter freigibt, siehst du sofort.',
    ],
  },
  {
    for: 'all',
    icon: '🏠',
    title: 'Die Startseite',
    image: 'start',
    points: [
      '„Weiterspielen“ bringt dich mit einem Tipp in deine aktuelle Runde.',
      'Darunter: deine Runden und deine Helden. Helden kannst du auch ohne Runde erstellen und später mitbringen.',
      'Neue Runde? „🔑 Beitreten“ und den 6-stelligen Code vom Spielleiter eingeben.',
    ],
  },
  {
    for: 'all',
    icon: '🏰',
    title: 'Die Lobby einer Runde',
    image: 'lobby',
    points: [
      'Oben dein Held mit Lebens- und EP-Balken, darunter deine Gefährten.',
      'Tippe auf einen Gefährten, um seine Gruppenkarte zu sehen (Zustände, öffentliche Notizen).',
      'Unten am Handy ist immer die Leiste: Runden · Lobby · Held · Karte · Bibliothek.',
    ],
  },
  {
    for: 'all',
    icon: '📜',
    title: 'Dein Charakterbogen',
    image: 'bogen',
    points: [
      'Reiter oben: ⚔️ Kampf · 🎲 Werte · ✨ Zauber · 🎒 Inventar · 📜 Merkmale · 📝 Notizen.',
      'Im Kampf-Reiter: Wert eintippen und „Schaden“ oder „Heilen“ – die Gruppe sieht deinen Lebensbalken.',
      'Zustände (z. B. vergiftet) mit „＋ Zustand“ setzen. Jedes ⓘ erklärt die Regel dahinter.',
      'Alle Werte (RK, Boni, TP) rechnet die App selbst aus.',
    ],
  },
  {
    for: 'all',
    icon: '✨',
    title: 'Erfahrung und Stufenaufstieg',
    points: [
      'Der Spielleiter verteilt die EP – du bekommst eine Meldung.',
      'Hast du genug EP, leuchtet auf deinem Bogen „⬆️ Stufe aufsteigen“. Vorher ist der Knopf gesperrt.',
      'Der Aufstieg führt dich Schritt für Schritt durch TP (würfeln oder Durchschnitt) und neue Fähigkeiten.',
    ],
  },
  {
    for: 'all',
    icon: '🎁',
    title: 'Gegenstände und Meldungen',
    image: 'meldungen',
    points: [
      'Gibt dir der Spielleiter etwas, erscheint eine Einblendung – antippen öffnet direkt dein Inventar.',
      'Gegenstand antippen: 🧪 Verbrauchen (danach weg) oder ✋ Gebraucht (bleibt, bis ♻️ wieder bereit).',
      '🤝 Mitspieler geben: der andere nimmt an – ohne den Spielleiter. Am 🏕️ Rastplatz legt ihr Dinge ab und nehmt sie euch.',
      'Selbst etwas gefunden? „🔍 Etwas gefunden“ in der Bibliothek – der Spielleiter bestätigt es.',
      'Dein Gewicht und deine Traglast rechnet die App mit.',
    ],
  },
  {
    for: 'all',
    icon: '🗺️',
    title: 'Die Karte mit Nebel',
    image: 'karte',
    points: [
      'Unter „Karte“ siehst du, was der Spielleiter aufgedeckt hat – der Rest liegt im Nebel. Betretet ihr einen neuen Raum, lichtet er sich live.',
      'Deinen eigenen Helden (lila Rand) schiebst du mit dem Finger über die Karte – er rastet im Raster ein.',
      'Mit zwei Fingern oder ＋/－ zoomen. Figuren im Nebel siehst du nicht.',
    ],
  },
  {
    for: 'all',
    icon: '📏',
    title: 'Entfernungen messen',
    image: 'messen',
    points: [
      'Tippe auf 📏 bei den Zoom-Knöpfen und zieh eine Linie: Die App zeigt Meter, Felder und die Luftlinie.',
      'Gezählt wird nach Spielregel (Diagonale = 1 Feld). Nichts wird gespeichert – einfach nochmal ziehen.',
      'Nochmal 📏 tippen, und du kannst wieder deinen Helden bewegen.',
    ],
  },
  {
    for: 'all',
    icon: '⚔️',
    title: 'Im Kampf',
    image: 'kampf',
    points: [
      'Startet der Spielleiter einen Kampf, erscheint unter der Karte die Reihenfolge.',
      'Würfle deine Initiative am Tisch und trag das Ergebnis bei „Deine Initiative“ ein.',
      'Wer dran ist, hat einen goldenen Ring und ▶ in der Liste. Lebensbalken der Monster siehst du, die genauen TP nicht.',
    ],
  },
  {
    for: 'all',
    icon: '📖',
    title: 'Kompendium und Hausregeln',
    points: [
      'Oben die 🔍 Lupe: Regeln, Zauber, Monster und Gegenstände nachschlagen.',
      'Unter „Hausregeln“ steht, was bei euch am Tisch anders gilt.',
      'Tipp: Im Profil-Menü (Kreis oben rechts) kannst du die App auf dem Handy installieren und Feedback schicken.',
    ],
  },

  // ---------------- Nur für den Spielleiter ----------------
  {
    for: 'gm',
    icon: '📜',
    title: 'Die Lobby als Spielleiter',
    image: 'lobby-sl',
    points: [
      'Du siehst die vollen Bögen aller Spieler und kannst TP, Zustände und Werte ändern.',
      '„✨ EP verteilen“: an alle oder einzelne, „jeder bekommt“ oder „aufteilen“.',
      'Spieler entfernen über das kleine ✕ in der Liste.',
      'Tipp: Als Spielleiter nimm am besten Laptop oder Tablet – Karte und Kampf haben dort mehr Platz.',
    ],
  },
  {
    for: 'gm',
    icon: '📚',
    title: 'Die Bibliothek verwalten',
    image: 'bibliothek',
    points: [
      'Gegenstände, Karten, Handouts und Effekte anlegen – beim Tippen schlägt die App Dinge aus dem Regelwerk vor (mit Preis und Gewicht).',
      'Neue Einträge sind zuerst versteckt. „Freischalten“ zeigt sie allen, „Geben“ schenkt sie einem Spieler.',
      'Ordner sind zugeklappt – antippen zum Öffnen.',
    ],
  },
  {
    for: 'gm',
    icon: '🛡️',
    title: 'Sicherheitsfragen',
    image: 'freischalten',
    points: [
      'Alles, was die Spieler sofort sehen oder was sich nicht rückgängig machen lässt, fragt vorher nach.',
      'Rote Knöpfe = löschen/entfernen. So gibst du nichts aus Versehen frei.',
    ],
  },
  {
    for: 'gm',
    icon: '🌫️',
    title: 'Karten und Nebel',
    image: 'nebel',
    points: [
      'Am besten am Laptop oder Tablet: „＋ Neue Karte“ (Bild hochladen oder aus der Bibliothek), dann „👁️ Den Spielern zeigen“.',
      'Reiter „🌫️ Nebel“: aufdecken mit Rechteck, Vieleck oder Pinsel. Das ist zuerst ein grüner Entwurf – erst „☀️ Freigeben“ deckt es für alle auf.',
      'Reiter „🏠 Räume“: Räume vorher einzeichnen (auch in der Werkstatt) und im Spiel mit einem Klick aufdecken.',
      'Reiter „📐 Raster“: den blauen Rahmen auf die aufgedruckten Kästchen ziehen (Ecke = Größe) – danach rasten Figuren ein und 📏 Messen zählt richtig.',
      '„📺 Tisch-Bildschirm“ gibt dir einen Link für Monitor oder Fernseher – ohne Anmeldung, zeigt nie den Nebel-Entwurf.',
    ],
  },
  {
    for: 'gm',
    icon: '⚔️',
    title: 'Figuren und Kampf',
    image: 'figuren',
    points: [
      'Reiter „⚔️ Figuren & Kampf“: links die Karte, rechts Kampf, Figuren und Begegnungen.',
      '„Alle stehen“ stellt die Helden auf. Monster suchst du im Kompendium (z. B. „Goblin“) – TP und RK kommen mit.',
      '👁 = versteckt: nur du siehst die Figur (Hinterhalt). Figuren im Nebel sind für Spieler ohnehin unsichtbar.',
      '„⚔️ Kampf beginnen“ → Spieler tragen ihre Initiative ein, Monster trägst du ein. „Nächster Zug ▶“ springt weiter, besiegte Monster werden übersprungen.',
      'Schaden und Heilung der Monster direkt in der Liste (🗡️ / 💚). Gewürfelt wird weiter am Tisch.',
    ],
  },
  {
    for: 'gm',
    icon: '📋',
    title: 'Begegnungen vorbereiten',
    image: 'begegnungen',
    points: [
      'Unter „Begegnungen“ planst du Monstergruppen pro Karte (auch schon in der Werkstatt).',
      'Die App zeigt die Schwierigkeit für eure Gruppe (leicht bis tödlich) und wie viele EP jeder Held bekommt.',
      'Im Spiel stellt „▶ Aufstellen“ alle Monster auf die Karte – oder „👁‍🗨 Versteckt“ für einen Hinterhalt, den nur du siehst.',
    ],
  },
  {
    for: 'gm',
    icon: '✨',
    title: 'EP verteilen',
    image: 'ep',
    points: [
      'Spieler auswählen, Zahl eingeben (oder +50/+100 …), fertig.',
      '„Aufteilen“ teilt z. B. die EP eines Monsters durch die Zahl der Spieler. Minuszahlen ziehen ab.',
    ],
  },
  {
    for: 'gm',
    icon: '🛠️',
    title: 'Werkstatt und Hausregeln',
    points: [
      'In der Werkstatt bereitest du Abenteuer in Ruhe vor – und lädst sie mit einem Klick (versteckt) in die Runde.',
      'Mit dem Teilen-Code kann ein anderer Spielleiter eine Kopie übernehmen.',
      'Hausregeln legst du beim Erstellen der Runde fest oder jederzeit später – die Spieler bekommen eine Meldung.',
    ],
  },
  {
    for: 'all',
    icon: '🎲',
    title: 'Viel Spaß am Tisch!',
    points: [
      'Diesen Rundgang findest du jederzeit wieder: Profil-Menü (Kreis oben rechts) → „🎓 App-Rundgang“.',
      'Etwas klemmt oder fehlt? Der 💬-Knopf unten rechts schickt dein Feedback direkt an uns.',
    ],
  },
]
