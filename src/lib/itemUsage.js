import { CATALOG } from '../data/catalog'

/**
 * Wie wird ein Gegenstand eingesetzt?
 *  'consume' = verbrauchen: danach ist er weg (Tränke, Munition, Fackeln, Rationen, Münzen …)
 *  'use'     = gebrauchen: bleibt im Inventar, ist aber erst nach „Wieder bereit“ (z. B. nach einer Rast)
 *              wieder einsetzbar (Zauberstab mit Ladungen, Heilerausrüstung, Falle, Netz …)
 *  'none'    = dauerhaft: Waffen, Rüstungen, Kleidung, Werkzeug – kein Knopf nötig
 * Der Spielleiter kann es je Eintrag festlegen (data.usage), sonst entscheidet die Liste unten.
 */
export const USAGE_OPTIONS = [
  { key: 'auto', label: 'Automatisch' },
  { key: 'consume', label: '🧪 Verbrauchen – danach weg' },
  { key: 'use', label: '✋ Gebrauchen – bleibt, bis „wieder bereit“' },
  { key: 'none', label: '🛡️ Dauerhaft – kein Benutzen-Knopf' },
]

const CONSUME = /trank|elixier|phiole|fl(a|ä)schchen|fackel|öl \(|^öl\b|ration|proviant|essen|pfeile?\b|bolzen|munition|kugeln|münze|schriftrolle|gift|säure|weihwasser|alchemistenfeuer|krähenfüße|kugellager|kerze|bombe|kräuter|salbe|verband|zunder/i
const CHARGES = /zauberstab|stab der|rute der|sendstein|falle|netz\b|heilerausrüstung|ladung/i
const DURABLE = /schwert|axt|hammer|bogen|armbrust|dolch|speer|schild|rüstung|panzer|kleidung|enterhaken|kletterhaken|seil|brechstange|werkzeug|laterne|spiegel|fernrohr|beutel|rucksack|ring|amulett|umhang|stiefel|brille|handschuhe|stirnband|schlüssel|karte/i

// Feste Zuordnung für Katalogeinträge, bei denen der Name allein nicht reicht
const BY_NAME = {
  'Heilerausrüstung': 'use',
  'Zauberstab der Geschosse': 'use',
  'Sendsteine': 'use',
  'Jagdfalle': 'use',
  'Netz': 'use',
  'Immerbrennende Fackel': 'none',
  'Nimmervoller Beutel': 'none',
  'Seil des Kletterns': 'none',
  'Rucksack': 'none',
  'Schlafsack': 'none',
  'Wasserschlauch': 'none',
}

const catalogCategory = Object.fromEntries(CATALOG.filter((e) => e.type === 'item').map((e) => [e.name, e.category]))

export function itemUsage(item) {
  if (!item || item.type !== 'item') return 'none'
  const set = item.data?.usage
  if (set && set !== 'auto') return set
  const name = item.name ?? ''
  if (BY_NAME[name]) return BY_NAME[name]
  const category = catalogCategory[name]
  if (category === '🧪 Trank') return 'consume'
  if (category === '⚔️ Waffe' || category === '🛡️ Rüstung') return 'none'
  if (CONSUME.test(name)) return 'consume'
  if (category === '✨ Magischer Gegenstand') return /ladung|täglich|pro tag/i.test(item.description ?? '') ? 'use' : 'none'
  if (CHARGES.test(name)) return 'use'
  if (category === '🎒 Ausrüstung' || DURABLE.test(name)) return 'none'
  // Unbekannte Funde: lieber „gebrauchen“ – dann ist nichts aus Versehen weg
  return 'use'
}
