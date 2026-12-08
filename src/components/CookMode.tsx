import { useEffect, useMemo, useRef, useState } from 'react'
import { X, ChevronLeft, ChevronRight, Play, Pause, RotateCcw, Plus, Check, ListChecks, Sun, Timer as TimerIcon, Refrigerator } from 'lucide-react'
import { Recipe, INGREDIENT_BY_ID, formatQty, norm } from '../lib/recipes'

interface T { left: number; endAt: number | null; done: boolean }   // left en ms
const STOP = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'frais', 'fraiche', 'fraiches', 'cuits', 'cuites', 'noir', 'noires', 'rape', 'concassees', 'surgeles', 'poudre', 'moulu'])
const mmss = (ms: number) => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }

/** Ingrédients cités dans le texte d'une étape (repérage par mots). */
export function stepIngredients(r: Recipe, text: string) {
  const t = norm(text)
  return r.ingredients.filter(({ id }) => {
    const name = INGREDIENT_BY_ID.get(id)?.name; if (!name) return false
    return norm(name).split(/[^a-zœ]+/).filter((w) => w.length >= 3 && !STOP.has(w)).some((w) => new RegExp(`(^|[^a-zœ])${w}`).test(t))
  })
}

interface Props { recipe: Recipe; portions: number; onClose: () => void; onFinish?: (portions: number) => string }

export default function CookMode({ recipe: r, portions, onClose, onFinish }: Props) {
  const n = r.steps.length
  const [i, setI] = useState(0)                         // n = écran de fin
  const [timers, setTimers] = useState<Record<number, T>>({})
  const [now, setNow] = useState(Date.now())
  const [showAll, setShowAll] = useState(false)
  const [awake, setAwake] = useState<'on' | 'off' | 'unsupported'>('off')
  const [summary, setSummary] = useState<string | null>(null)
  const audio = useRef<AudioContext | null>(null)
  const k = portions / r.servings
  const done = i >= n
  const running = Object.values(timers).some((t) => t.endAt !== null)

  const beep = () => {
    try {
      const ctx = audio.current; if (!ctx) return
      for (let b = 0; b < 3; b++) {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination)
        const t0 = ctx.currentTime + b * 0.4; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.4, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3)
        o.start(t0); o.stop(t0 + 0.32)
      }
    } catch { /* son indisponible */ }
    try { navigator.vibrate?.([300, 150, 300, 150, 300]) } catch { /* ignore */ }
  }

  // Horloge : tourne tant qu'un minuteur est actif ; le temps restant se calcule à partir de l'heure de fin.
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      const t = Date.now(); setNow(t)
      setTimers((cur) => {
        let fired = false; const next = { ...cur }
        for (const [s, v] of Object.entries(cur)) if (v.endAt !== null && v.endAt <= t) { next[Number(s)] = { left: 0, endAt: null, done: true }; fired = true }
        if (fired) beep()
        return fired ? next : cur
      })
    }, 250)
    return () => window.clearInterval(id)
  }, [running])

  // Écran maintenu allumé quand le navigateur le permet.
  useEffect(() => {
    if (!('wakeLock' in navigator)) { setAwake('unsupported'); return }
    let lock: WakeLockSentinel | null = null; let cancelled = false
    const ask = async () => {
      try { lock = await navigator.wakeLock.request('screen'); if (cancelled) { lock.release().catch(() => undefined); return } setAwake('on'); lock.addEventListener('release', () => setAwake('off')) } catch { setAwake('off') }
    }
    ask()
    const vis = () => { if (document.visibilityState === 'visible') ask() }
    document.addEventListener('visibilitychange', vis)
    return () => { cancelled = true; document.removeEventListener('visibilitychange', vis); lock?.release().catch(() => undefined) }
  }, [])

  useEffect(() => {
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setI((v) => Math.min(n, v + 1))
      if (e.key === 'ArrowLeft') setI((v) => Math.max(0, v - 1))
    }
    window.addEventListener('keydown', key)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', key) }
  }, [n, onClose])

  const ensureAudio = () => {
    try { audio.current = audio.current ?? new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)(); audio.current.resume() } catch { /* ignore */ }
  }
  const remaining = (s: number, t?: T) => { const base = r.steps[s].timer! * 60000; if (!t) return base; return t.endAt !== null ? Math.max(0, t.endAt - now) : t.left }
  const start = (s: number) => { ensureAudio(); setNow(Date.now()); setTimers((c) => ({ ...c, [s]: { left: 0, endAt: Date.now() + (c[s] && !c[s].done ? remaining(s, c[s]) : r.steps[s].timer! * 60000), done: false } })) }
  const pause = (s: number) => setTimers((c) => ({ ...c, [s]: { left: Math.max(0, (c[s].endAt ?? Date.now()) - Date.now()), endAt: null, done: false } }))
  const reset = (s: number) => setTimers((c) => { const x = { ...c }; delete x[s]; return x })
  const addMinute = (s: number) => setTimers((c) => { const t = c[s]; if (!t) return c; return { ...c, [s]: t.endAt !== null ? { ...t, endAt: t.endAt + 60000 } : { left: t.left + 60000, endAt: null, done: false } } })

  const others = Object.entries(timers).map(([s, t]) => ({ s: Number(s), t })).filter(({ s, t }) => s !== i && (t.endAt !== null || t.done || t.left > 0))
  const stepIngs = useMemo(() => (done ? [] : stepIngredients(r, r.steps[i].text)), [r, i, done])
  const IngList = ({ list }: { list: { id: string; qty: number }[] }) => (
    <ul className="divide-y divide-sage-100 rounded-2xl border border-sage-100 bg-paper">
      {list.map(({ id, qty }) => <li key={id} className="flex justify-between px-4 py-2.5 text-base"><span>{INGREDIENT_BY_ID.get(id)?.name ?? id}</span><span className="font-semibold">{formatQty(id, qty * k)}</span></li>)}
    </ul>
  )

  const step = done ? null : r.steps[i]; const t = done || !step?.timer ? undefined : timers[i]
  return (
    <div role="dialog" aria-modal="true" aria-label={`Mode cuisine : ${r.name}`} className="fixed inset-0 z-40 flex flex-col bg-cream" onClick={(e) => e.stopPropagation()}>
      <header className="flex items-center gap-3 border-b border-sage-100 bg-paper px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button aria-label="Quitter le mode cuisine" onClick={onClose} className="rounded-full p-2.5 hover:bg-sage-100"><X size={22} /></button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg">{r.name}</p>
          <p className="text-xs text-sage-700">{portions} portion{portions > 1 ? 's' : ''}{!done && ` · étape ${i + 1} sur ${n}`}</p>
        </div>
        <span title={awake === 'on' ? 'L’écran reste allumé' : awake === 'unsupported' ? 'Votre navigateur ne permet pas de garder l’écran allumé' : 'L’écran peut se mettre en veille'} className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs ${awake === 'on' ? 'bg-sage-100 text-sage-900' : 'bg-terra-100 text-terra-700'}`}>
          <Sun size={14} />{awake === 'on' ? 'Écran actif' : awake === 'unsupported' ? 'Veille possible' : 'Veille possible'}
        </span>
      </header>
      <div className="h-1.5 bg-sage-100" role="progressbar" aria-valuemin={0} aria-valuemax={n} aria-valuenow={Math.min(i, n)}><div className="h-full bg-terra-500 transition-all" style={{ width: `${(Math.min(i, n) / n) * 100}%` }} /></div>

      {others.length > 0 && (
        <ul className="flex gap-2 overflow-x-auto bg-sage-100 px-4 py-2 text-sm" aria-label="Autres minuteurs">
          {others.map(({ s, t: tm }) => (
            <li key={s}><button onClick={() => setI(s)} className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 ${tm.done ? 'bg-terra-500 text-paper' : 'bg-paper'}`}>
              <TimerIcon size={14} />Étape {s + 1} : {tm.done ? 'terminé' : mmss(remaining(s, tm))}</button></li>
          ))}
        </ul>
      )}

      <main className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-5 py-6">
        {done ? (
          <div className="space-y-5 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-sage-100 text-sage-700"><Check size={32} /></span>
            <h2 className="font-display text-3xl">Bon appétit !</h2>
            <p className="text-sage-700">{r.name} est prêt.</p>
            {onFinish && !summary && <button className="btn-primary px-6 py-3" onClick={() => setSummary(onFinish(portions))}><Refrigerator size={18} />Retirer les ingrédients de mon garde-manger</button>}
            {summary && <p role="status" className="rounded-2xl bg-sage-100 px-4 py-3 text-left text-sm">{summary}</p>}
            <div><button className="btn-soft" onClick={onClose}>Fermer</button></div>
          </div>
        ) : (
          <div className="space-y-6">
            <p className="font-display text-2xl leading-snug sm:text-3xl">{step!.text}</p>
            {step!.timer && (
              <section aria-label="Minuteur" className={`rounded-3xl border p-5 text-center ${t?.done ? 'border-terra-500 bg-terra-100' : 'border-sage-100 bg-paper'}`}>
                <div className="font-display text-5xl tabular-nums" aria-live="off">{t?.done ? '00:00' : mmss(remaining(i, t))}</div>
                {t?.done && <p role="alert" className="mt-1 font-semibold text-terra-700">Temps écoulé</p>}
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {t?.endAt != null ? <button className="btn-soft" onClick={() => pause(i)}><Pause size={18} />Pause</button>
                    : <button className="btn-primary" onClick={() => start(i)}><Play size={18} />{t && !t.done && t.left > 0 ? 'Reprendre' : 'Démarrer'}</button>}
                  {t && <button className="btn-soft" onClick={() => addMinute(i)}><Plus size={18} />1 min</button>}
                  {t && <button className="btn-soft" onClick={() => reset(i)} aria-label="Réinitialiser le minuteur"><RotateCcw size={18} /></button>}
                </div>
              </section>
            )}
            {stepIngs.length > 0 && <section><h3 className="mb-2 font-display text-lg">Pour cette étape</h3><IngList list={stepIngs} /></section>}
            <button className="btn-soft" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}><ListChecks size={18} />{showAll ? 'Masquer' : 'Voir'} tous les ingrédients</button>
            {showAll && <IngList list={r.ingredients} />}
          </div>
        )}
      </main>

      {!done && (
        <footer className="flex gap-3 border-t border-sage-100 bg-paper px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button className="btn-soft flex-1 py-3.5 text-base" disabled={i === 0} onClick={() => setI(i - 1)}><ChevronLeft size={20} />Précédent</button>
          <button className="btn-primary flex-[2] py-3.5 text-base" onClick={() => setI(i + 1)}>{i === n - 1 ? 'Terminer' : 'Étape suivante'}{i === n - 1 ? <Check size={20} /> : <ChevronRight size={20} />}</button>
        </footer>
      )}
    </div>
  )
}
