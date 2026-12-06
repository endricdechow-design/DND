import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { translateError } from '../lib/errors'

/**
 * Neues Passwort setzen – erscheint, wenn man über den Link aus der
 * „Passwort vergessen“-Mail kommt (man ist dann schon angemeldet).
 */
export default function NewPasswordPage() {
  const { session, finishRecovery, signOut } = useAuth()
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (password.length < 6) return setError('Das Passwort muss mindestens 6 Zeichen lang sein.')
    if (password !== repeat) return setError('Die beiden Passwörter stimmen nicht überein.')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setError(translateError(error.message))
    else setDone(true)
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="card w-full max-w-md space-y-5 border-amber-800/50">
        <div className="text-center">
          <p className="text-5xl" aria-hidden>{done ? '✅' : '🔑'}</p>
          <h1 className="title mt-2 text-2xl">{done ? 'Passwort geändert' : 'Neues Passwort'}</h1>
          {session?.user?.email && (
            <p className="mt-1 text-sm text-stone-400">
              für <span className="text-stone-200">{session.user.email}</span>
            </p>
          )}
        </div>

        {done ? (
          <>
            <p className="alert-info">Fertig! Ab jetzt meldest du dich mit dem neuen Passwort an.</p>
            <button type="button" className="btn-primary w-full" onClick={finishRecovery}>Weiter zur App</button>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label" htmlFor="new-password">Neues Passwort</label>
              <input
                id="new-password"
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mindestens 6 Zeichen"
                autoComplete="new-password"
                minLength={6}
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="repeat-password">Passwort wiederholen</label>
              <input
                id="repeat-password"
                type="password"
                className="input"
                value={repeat}
                onChange={(e) => setRepeat(e.target.value)}
                autoComplete="new-password"
                minLength={6}
                required
              />
            </div>
            {error && <p className="alert-error">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? 'Einen Moment …' : 'Passwort speichern'}
            </button>
            <button type="button" className="btn-ghost w-full text-sm" onClick={signOut}>Abbrechen</button>
          </form>
        )}
      </div>
    </div>
  )
}
