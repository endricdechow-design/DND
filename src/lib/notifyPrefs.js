import { useSyncExternalStore } from 'react'

// =====================================================================
//  Einstellungen für Einblendungen (gelten nur auf diesem Gerät)
//  foundAlerts: Spielleiter sieht eine Einblendung, wenn ein Spieler
//  „Etwas gefunden“ meldet. Aus = Ruhe; die Funde stehen trotzdem in
//  der Bibliothek unter „Offene Funde“ (mit Zähler in der Lobby).
// =====================================================================
const KEY = 'dnd:found-alerts-off'
const EVENT = 'dnd:notify-prefs'

export function foundAlertsOn() {
  try {
    return localStorage.getItem(KEY) !== '1'
  } catch {
    return true
  }
}

export function setFoundAlerts(on) {
  try {
    if (on) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, '1')
  } catch {
    // z. B. privates Fenster – dann gilt es nur bis zum Neuladen nicht
  }
  window.dispatchEvent(new Event(EVENT))
}

function subscribe(callback) {
  window.addEventListener(EVENT, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}

export function useFoundAlerts() {
  return useSyncExternalStore(subscribe, foundAlertsOn, () => true)
}
