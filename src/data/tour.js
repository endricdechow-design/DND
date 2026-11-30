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
      'Unten am Handy ist immer die Leiste: Lobby · Held · Karte · Bibliothek.',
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
      'Im Inventar kannst du Tränke & Co. „benutzen“ – der Spielleiter bekommt Bescheid.',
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
      'Unter „Karte“ siehst du, was der Spielleiter aufgedeckt hat – der Rest liegt im Nebel.',
      'Betretet ihr einen neuen Raum, lichtet sich der Nebel live.',
      'Mit zwei Fingern zoomen. Am Tisch läuft die Karte zusätzlich groß auf dem Bildschirm.',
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
    title: 'Nebel aufdecken',
    image: 'nebel',
    points: [
      'Karte anlegen, „Den Spielern zeigen“ – dann aufdecken mit Rechteck, Vieleck oder Pinsel.',
      'Was du einzeichnest, ist zuerst ein grüner Entwurf. Erst „☀️ Freigeben“ deckt es für alle auf.',
      'Räume vorbereiten (auch in der Werkstatt) und im Spiel mit einem Tipp aufdecken. Das Raster stellst du im Reiter „📐 Raster“ ein.',
      '„📺 Tisch-Bildschirm“ gibt dir einen Link für Monitor oder Fernseher – ohne Anmeldung.',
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
