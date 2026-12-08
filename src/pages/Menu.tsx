import { useMemo, useState } from 'react'
import { RefreshCw, Sparkles, Copy, History, RotateCcw, AlertTriangle, Wallet, Flame, Repeat2, ShieldCheck } from 'lucide-react'
import { BUILTIN_RECIPES, derive, euro } from '../lib/recipes'
import { MODES, ModeId, Plan, generatePlan, replaceSlot, planCost, planKcalPerDay } from '../lib/planner'
import { AppData, EMPTY_SHOPPING } from '../types'
import { emojiFor } from '../components/RecipeArt'
import RecipeDetail from '../components/RecipeDetail'
import { deductFromPantry, expiringIds } from '../lib/pantry'

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']
const MAX_HISTORY = 20

export default function Menu({ data, setData }: { data: AppData; setData: (d: AppData) => void }) {
  const [mode, setMode] = useState<ModeId>(data.plan?.mode ?? 'semaine')
  const [warnings, setWarnings] = useState<string[]>([])
  const [openId, setOpenId] = useState<string | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const all = useMemo(() => [...BUILTIN_RECIPES, ...data.customRecipes], [data.customRecipes])
  const byId = useMemo(() => new Map(all.map((r) => [r.id, r])), [all])
  const { plan, profile } = data
  const cost = plan ? planCost(plan, all) : 0

  /** Adopte un plan comme menu en cours ; l'ancien passe dans l'historique et la liste de courses repart de zéro. */
  const adopt = (next: Plan) => setData({
    ...data, plan: next, history: [...(plan ? [plan] : []), ...data.history.filter((h) => h.id !== next.id)].slice(-MAX_HISTORY),
    shopping: { ...EMPTY_SHOPPING, manual: data.shopping.manual }
  })
  const generate = () => {
    const res = generatePlan(all, profile, data.favorites, mode, undefined, expiringIds(data.pantry))
    setWarnings(res.warnings)
    if (res.plan.slots.length) adopt(res.plan)
  }
  const replace = (i: number) => {
    if (!plan) return
    const next = replaceSlot(plan, i, all, profile, data.favorites, expiringIds(data.pantry))
    if (!next) return setWarnings(['Aucune autre recette compatible pour ce repas.'])
    setWarnings([]); setData({ ...data, plan: next, shopping: { ...EMPTY_SHOPPING, manual: data.shopping.manual } })
  }
  const clone = (p: Plan) => adopt({ ...p, id: `plan-${Date.now()}`, createdAt: new Date().toISOString() })
  const open = openId ? byId.get(openId) : undefined
  const over = plan ? cost > profile.weeklyBudget : false

  return (
    <div className="space-y-5">
      <header><h1 className="font-display text-3xl">Menu de la semaine</h1>
        <p className="mt-1 text-sage-700">Un menu composé selon vos allergies, votre budget et vos goûts.</p></header>

      <div className="card space-y-3 p-4">
        <label className="block"><span className="mb-1 block text-sm font-medium">Type de menu</span>
          <select className="field" value={mode} onChange={(e) => setMode(e.target.value as ModeId)}>
            {MODES.map((m) => <option key={m.id} value={m.id}>{m.label} ({m.desc})</option>)}
          </select></label>
        <button className="btn-primary w-full py-3" onClick={generate}><Sparkles size={18} />Générer une nouvelle semaine</button>
      </div>

      {warnings.map((w) => <p key={w} role="status" className="flex items-start gap-2 rounded-2xl bg-terra-100 px-4 py-2 text-sm text-terra-700"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{w}</p>)}

      {!plan || plan.slots.length === 0 ? (
        <div className="card p-10 text-center text-sage-700">Aucun menu pour l’instant. Choisissez un type de menu puis générez votre semaine.</div>
      ) : (
        <>
          <section className="card grid grid-cols-3 gap-2 p-4 text-center text-sm" aria-label="Résumé du menu">
            <a href="#budget" aria-label="Détail du budget"><Wallet size={18} className={`mx-auto ${over ? 'text-terra-500' : 'text-sage-700'}`} /><div className="mt-1 font-semibold">{euro(cost)}</div><div className="text-xs text-sage-700">sur {euro(profile.weeklyBudget)}</div></a>
            <div><Flame size={18} className="mx-auto text-sage-700" /><div className="mt-1 font-semibold">{planKcalPerDay(plan, all)} kcal</div><div className="text-xs text-sage-700">par jour et par portion</div></div>
            <div><ShieldCheck size={18} className="mx-auto text-sage-700" /><div className="mt-1 font-semibold">{plan.portions} portion{plan.portions > 1 ? 's' : ''}</div><div className="text-xs text-sage-700">{profile.adults} adulte{profile.adults > 1 ? 's' : ''}, {profile.children} enfant{profile.children > 1 ? 's' : ''}</div></div>
          </section>
          {over && <p className="text-sm text-terra-700">Le coût estimé dépasse le budget hebdomadaire.</p>}

          <ol className="space-y-3">
            {Array.from({ length: plan.days }, (_, d) => (
              <li key={d} className="card p-4">
                <h2 className="mb-2 font-display text-lg">{DAYS[d % 7]}{plan.days > 7 ? ` (jour ${d + 1})` : ''}</h2>
                <ul className="divide-y divide-sage-100">
                  {plan.slots.map((s, i) => ({ s, i })).filter(({ s }) => s.day === d).map(({ s, i }) => {
                    const r = byId.get(s.recipeId); const left = s.leftoverOf !== undefined
                    if (!r) return <li key={i} className="py-2 text-sm text-terra-700">Recette supprimée : remplacez ce repas.</li>
                    return (
                      <li key={i} className="flex items-center gap-3 py-2.5">
                        <span className="text-2xl" aria-hidden>{emojiFor(r)}</span>
                        <button className="min-w-0 flex-1 text-left" onClick={() => setOpenId(r.id)}>
                          <span className="block text-xs text-sage-700">{s.meal}{left && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-sage-100 px-2 py-0.5"><Repeat2 size={11} />restes</span>}</span>
                          <span className="block truncate font-medium">{r.name}</span>
                          <span className="block text-xs text-sage-700">{derive(r).total} min, {euro(derive(r).costPerServing)} / portion</span>
                        </button>
                        <button className="rounded-full p-2.5 hover:bg-sage-100" aria-label={`Remplacer ${r.name}`} onClick={() => replace(i)}><RefreshCw size={18} /></button>
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
          </ol>
          <button className="btn-soft" onClick={() => clone(plan)}><Copy size={17} />Dupliquer cette semaine</button>
        </>
      )}

      {data.history.length > 0 && (
        <section>
          <button className="btn-soft" aria-expanded={showHistory} onClick={() => setShowHistory(!showHistory)}><History size={17} />Historique ({data.history.length})</button>
          {showHistory && (
            <ul className="card mt-3 divide-y divide-sage-100">
              {[...data.history].reverse().map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 p-4 text-sm">
                  <div><div className="font-medium">{new Date(h.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}, {MODES.find((m) => m.id === h.mode)?.label}</div>
                    <div className="text-sage-700">{h.days} jours, {euro(planCost(h, all))}</div></div>
                  <button className="btn-soft shrink-0" onClick={() => clone(h)}><RotateCcw size={16} />Réutiliser</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {open && <RecipeDetail key={open.id} recipe={open} profile={profile} favorite={data.favorites.includes(open.id)}
        onFavorite={() => setData({ ...data, favorites: data.favorites.includes(open.id) ? data.favorites.filter((x) => x !== open.id) : [...data.favorites, open.id] })} onDeduct={(r, p) => { const res = deductFromPantry(data, r, p); setData(res.data); return res.summary }} onClose={() => setOpenId(null)} />}
    </div>
  )
}
