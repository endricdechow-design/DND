import { supabase } from './supabase'
/**
 * Zuteilungen laden – mit „gebraucht“-Zähler. Fehlt die Spalte noch (SQL-Datei 017 nicht
 * ausgeführt), ohne sie laden, damit das Inventar trotzdem angezeigt wird.
 */
export async function selectAssignments(columns, filter) {
  const first = await filter(supabase.from('library_assignments').select(`${columns}, used`))
  if (!first.error) return first
  return filter(supabase.from('library_assignments').select(columns))
}
