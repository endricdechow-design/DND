import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { translateError } from '../lib/errors'
import { WORKSHOP_TYPES } from '../data/library'
import PageHeader from '../components/PageHeader'
import Modal from '../components/Modal'
import ListRow, { List, RowIcon } from '../components/ListRow'

/**
 * Spielleiter-Werkstatt: Übersicht der eigenen Abenteuer.
 */
export default function WorkshopPage() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [adventures, setAdventures] = useState(null)
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState(null) // 'create' | 'import'

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('adventures')
      .select('id, name, description, updated_at, adventure_items(type)')
      .order('updated_at', { ascending: false })
    if (error) setError(translateError(error.message))
    setAdventures(data ?? [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function create(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { data, error } = await supabase.from('adventures').insert({ owner_id: profile.id, name: name.trim() }).select('id').single()
    setBusy(false)
    if (error) return setError(translateError(error.message))
    navigate(`/werkstatt/${data.id}`)
  }

  async function importByCode(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { data, error } = await supabase.rpc('import_shared_adventure', { p_code: code })
    setBusy(false)
    if (error) return setError(translateError(error.message))
    navigate(`/werkstatt/${data}`)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon="🛠️"
        eyebrow="Nur für dich"
        title="Spielleiter-Werkstatt"
        subtitle="Bereite Abenteuer in Ruhe vor – Gegenstände, Karten, Handouts, Effekte und NSCs. Später lädst du sie mit einem Klick in deine Runde."
      />

      {error && <p className="alert-error">{error}</p>}

      {/* Meine Abenteuer als schmale Liste */}
      <section className="space-y-2">
        <h2 className="px-1 text-sm font-semibold uppercase tracking-wider text-stone-500">Meine Abenteuer</h2>
        {adventures === null ? (
          <div className="skeleton h-24 rounded-xl" />
        ) : adventures.length === 0 ? (
          <p className="rounded-xl border border-dashed border-stone-700 p-6 text-center text-stone-400">Noch keine Abenteuer. Leg unten dein erstes an!</p>
        ) : (
          <List>
            {adventures.map((a) => (
              <li key={a.id}>
                <ListRow
                  to={`/werkstatt/${a.id}`}
                  icon={<RowIcon tone="amber">📜</RowIcon>}
                  title={a.name}
                  subtitle={
                    WORKSHOP_TYPES.map((t) => {
                      const n = a.adventure_items.filter((i) => i.type === t.key).length
                      return n ? `${t.icon} ${n}` : null
                    })
                      .filter(Boolean)
                      .join('  ') || 'noch leer'
                  }
                />
              </li>
            ))}
          </List>
        )}
      </section>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn-ghost justify-center py-3" onClick={() => setDialog('create')}>＋ Neues Abenteuer</button>
        <button type="button" className="btn-ghost justify-center py-3" onClick={() => setDialog('import')}>📥 Übernehmen</button>
      </div>

      {dialog && (
        <Modal onClose={() => setDialog(null)}>
          {dialog === 'create' ? (
            <form onSubmit={create} className="space-y-3">
              <h2 className="title pr-8 text-2xl">✨ Neues Abenteuer</h2>
              <input className="input" value={name} maxLength={80} autoFocus onChange={(e) => setName(e.target.value)} placeholder="z. B. Die verlassene Mine" required />
              {error && <p className="alert-error">{error}</p>}
              <button type="submit" className="btn-primary w-full" disabled={busy || !name.trim()}>Anlegen</button>
            </form>
          ) : (
            <form onSubmit={importByCode} className="space-y-3">
              <h2 className="title pr-8 text-2xl">📥 Abenteuer übernehmen</h2>
              <p className="text-sm text-stone-400">Mit dem Teilen-Code eines anderen Spielleiters bekommst du eine eigene Kopie seines Abenteuers.</p>
              <input className="input text-center font-mono uppercase tracking-widest" value={code} maxLength={8} autoFocus
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="Teilen-Code" />
              {error && <p className="alert-error">{error}</p>}
              <button type="submit" className="btn-primary w-full" disabled={busy || code.length !== 8}>Kopie übernehmen</button>
            </form>
          )}
        </Modal>
      )}
    </div>
  )
}
