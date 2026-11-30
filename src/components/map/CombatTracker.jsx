import { useState } from 'react'
import { initiativeOrder } from '../../lib/tokens'
import { CLASS_ICONS, hpStatus } from '../../lib/party'
import { ask } from '../../lib/confirm'

/**
 * Kampf-Liste: Initiative-Reihenfolge, wer ist am Zug, Runden.
 * Spielleiter steuert alles; Spieler tragen nur die Initiative ihres Helden ein.
 * Gewürfelt wird am Tisch – hier wird nur das Ergebnis eingetragen.
 */
export default function CombatTracker({ tokens, combat, isGM, myUserId, actions, mapId, onSelect, selectedId }) {
  const active = combat?.active
  const order = initiativeOrder(tokens)
  const waiting = tokens.filter((t) => t.initiative == null)
  const mine = tokens.find((t) => t.kind === 'hero' && t.ownerId === myUserId)

  if (!active && !isGM) return null

  return (
    <section className="overflow-hidden rounded-xl border border-stone-800 bg-stone-900/60">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 px-4 py-3">
        <h3 className="font-display text-lg font-bold text-amber-200">
          ⚔️ {active ? `Kampf · Runde ${combat.round}` : 'Kampf'}
        </h3>
        {isGM &&
          (active ? (
            <div className="flex gap-2">
              <button type="button" className="btn-primary px-3 py-1.5 text-sm" onClick={() => actions.nextTurn(mapId)} disabled={!order.length}>
                Nächster Zug ▶
              </button>
              <button
                type="button"
                className="btn-ghost px-3 py-1.5 text-sm"
                onClick={async () => (await ask('Kampf beenden? Die Initiative aller Figuren wird zurückgesetzt.', { title: 'Kampf beenden?', confirmLabel: '🏳️ Beenden' })) && actions.endCombat()}
              >
                Beenden
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn-primary px-3 py-1.5 text-sm"
              onClick={async () => (await ask('Alle sehen jetzt die Kampf-Liste und können ihre Initiative eintragen.', { title: 'Kampf beginnen?', confirmLabel: '⚔️ Los' })) && actions.startCombat()}
            >
              ⚔️ Kampf beginnen
            </button>
          ))}
      </div>

      {!active ? (
        <p className="p-4 text-sm text-stone-500">Stell zuerst Figuren auf und starte dann den Kampf. Jeder würfelt seine Initiative am Tisch und trägt sie hier ein.</p>
      ) : (
        <>
          {mine && mine.initiative == null && (
            <InitiativeAsk token={mine} onSave={(v) => actions.setInitiative(mine, v)} />
          )}
          <ul className="divide-y divide-stone-800">
            {[...order, ...waiting].map((t) => (
              <TrackerRow
                key={t.id}
                token={t}
                isCurrent={combat.current_token_id === t.id}
                isSelected={selectedId === t.id}
                isGM={isGM}
                canEditInitiative={isGM || t.ownerId === myUserId}
                actions={actions}
                onSelect={onSelect}
              />
            ))}
            {tokens.length === 0 && <li className="p-4 text-sm text-stone-500">Noch keine Figuren auf dieser Karte.</li>}
          </ul>
          {!combat.current_token_id && order.length > 0 && isGM && (
            <p className="border-t border-stone-800 px-4 py-2 text-xs text-stone-500">Wenn alle eingetragen sind: „Nächster Zug ▶“ startet mit dem Höchsten.</p>
          )}
        </>
      )}
    </section>
  )
}

function InitiativeAsk({ token, onSave }) {
  const [value, setValue] = useState('')
  return (
    <form
      className="flex flex-wrap items-center gap-2 border-b border-amber-700/50 bg-amber-950/30 px-4 py-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (value !== '') onSave(Number(value))
      }}
    >
      <span className="text-sm text-amber-100">🎲 Deine Initiative für {token.name}:</span>
      <input className="input w-20 py-1.5 text-center" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/[^0-9-]/g, ''))} placeholder="z. B. 14" />
      <button type="submit" className="btn-primary px-3 py-1.5 text-sm" disabled={value === ''}>Eintragen</button>
    </form>
  )
}

function TrackerRow({ token, isCurrent, isSelected, isGM, canEditInitiative, actions, onSelect }) {
  const [ini, setIni] = useState(token.initiative ?? '')
  const [prev, setPrev] = useState(token.initiative)
  if (token.initiative !== prev) {
    setPrev(token.initiative)
    setIni(token.initiative ?? '')
  }
  const [amount, setAmount] = useState('')
  const hp = token.hp_percent != null ? hpStatus(token.hp_percent) : null
  const dead = token.kind !== 'hero' && token.hp_percent === 0
  const icon = token.kind === 'hero' ? CLASS_ICONS[token.class] ?? '🧝' : token.kind === 'npc' ? '🧑' : '👹'
  const value = Math.max(0, Math.floor(Number(amount) || 0))
  const changeHp = (delta) => {
    actions.update(token, { hp_current: Math.max(0, Math.min(token.hp_max ?? 9999, (token.hp_current ?? 0) + delta)) })
    setAmount('')
  }

  return (
    <li className={`px-3 py-2 ${isCurrent ? 'bg-amber-500/15' : isSelected ? 'bg-stone-800/60' : ''} ${dead ? 'opacity-50' : ''}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {/* Initiative */}
        {canEditInitiative ? (
          <input
            className="w-12 rounded-lg border border-stone-700 bg-stone-950 py-1.5 text-center text-sm font-bold text-amber-200"
            inputMode="numeric"
            value={ini}
            placeholder="–"
            aria-label={`Initiative ${token.name}`}
            onChange={(e) => setIni(e.target.value.replace(/[^0-9-]/g, ''))}
            onBlur={() => String(ini) !== String(token.initiative ?? '') && actions.setInitiative(token, ini === '' ? null : Number(ini))}
          />
        ) : (
          <span className="w-12 text-center text-sm font-bold text-amber-200">{token.initiative ?? '–'}</span>
        )}
        <button type="button" onClick={() => onSelect?.(token)} className="flex min-w-[9rem] flex-1 items-center gap-2 text-left">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 ${token.kind === 'hero' ? 'border-violet-500' : token.kind === 'npc' ? 'border-amber-500' : 'border-red-600'}`}>
            {token.image_url ? <img src={token.image_url} alt="" className="h-full w-full object-cover" /> : <span aria-hidden>{icon}</span>}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-stone-100">
              {isCurrent && '▶ '}
              {token.hidden && '👁‍🗨 '}
              {token.name}
              {dead && ' 💀'}
            </span>
            {hp && (
              <span className="mt-0.5 flex items-center gap-2">
                <span className="h-1 w-20 overflow-hidden rounded-full bg-stone-800">
                  <span className={`block h-full ${hp.bar}`} style={{ width: `${token.hp_percent}%` }} />
                </span>
                {isGM && token.kind !== 'hero' && token.hp_max > 0 && (
                  <span className="text-xs text-stone-400">{token.hp_current}/{token.hp_max} TP</span>
                )}
              </span>
            )}
          </span>
        </button>
        {isGM && token.kind !== 'hero' && token.hp_max > 0 && (
          <div className="ml-auto flex items-center gap-1">
            <input
              className="w-12 rounded-lg border border-stone-700 bg-stone-950 py-1.5 text-center text-sm"
              inputMode="numeric"
              value={amount}
              placeholder="TP"
              aria-label={`Schaden oder Heilung für ${token.name}`}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))}
            />
            <button type="button" className="rounded-lg border border-red-900/60 px-2 py-1.5 text-sm text-red-300 hover:bg-red-950/60" disabled={!value} onClick={() => changeHp(-value)} title="Schaden">🗡️</button>
            <button type="button" className="rounded-lg border border-stone-700 px-2 py-1.5 text-sm hover:bg-stone-800" disabled={!value} onClick={() => changeHp(value)} title="Heilen">💚</button>
          </div>
        )}
      </div>
    </li>
  )
}
