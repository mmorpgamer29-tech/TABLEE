import { useMemo, useState } from 'react'
import { ArrowLeft, Plus, Trash2, Wallet, Receipt, RotateCcw, Search, CheckCircle2, AlertTriangle } from 'lucide-react'
import { AppData, Expense, StoreId } from '../types'
import { BUILTIN_RECIPES, INGREDIENTS, derive, euro } from '../lib/recipes'
import { planCost, cookedPortions } from '../lib/planner'
import { STORES, defaultPrice, fmtPrice, priceUnit, storeName } from '../lib/prices'

function Bar({ value, max, over }: { value: number; max: number; over?: boolean }) {
  const w = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return <div className="h-2.5 overflow-hidden rounded-full bg-sage-100" aria-hidden><div className={`h-full rounded-full ${over ? 'bg-terra-500' : 'bg-sage-500'}`} style={{ width: `${w}%` }} /></div>
}

export default function Budget({ data, setData }: { data: AppData; setData: (d: AppData) => void }) {
  const [label, setLabel] = useState('Courses'), [amount, setAmount] = useState('')
  const [search, setSearch] = useState(''), [confirm, setConfirm] = useState(false), [err, setErr] = useState('')
  const all = useMemo(() => [...BUILTIN_RECIPES, ...data.customRecipes], [data.customRecipes])
  const { plan, profile, store } = data
  const byId = useMemo(() => new Map(all.map((r) => [r.id, r])), [all])
  const planned = plan ? planCost(plan, all) : 0
  const mine = plan ? data.expenses.filter((e) => e.planId === plan.id) : []
  const real = mine.reduce((t, e) => t + e.amount, 0)
  const budget = profile.weeklyBudget
  const myPrices = data.prices[store] ?? {}
  const customCount = Object.keys(myPrices).length

  const addExpense = () => {
    const a = Number(amount.replace(',', '.'))
    if (!plan) return setErr('Générez d’abord un menu pour y rattacher vos dépenses.')
    if (!Number.isFinite(a) || a <= 0) return setErr('Indiquez un montant supérieur à zéro.')
    const e: Expense = { id: `e-${Date.now()}`, planId: plan.id, label: label.trim() || 'Courses', amount: Math.round(a * 100) / 100, date: new Date().toISOString() }
    setData({ ...data, expenses: [...data.expenses, e] }); setAmount(''); setErr('')
  }
  const setPrice = (id: string, raw: string) => {
    const next = { ...myPrices }
    const v = Number(raw.replace(',', '.'))
    if (raw.trim() === '' || !Number.isFinite(v) || v < 0) delete next[id]; else next[id] = v
    setData({ ...data, prices: { ...data.prices, [store]: next } })
  }
  const planList = useMemo(() => [...data.history, ...(plan ? [plan] : [])].reverse(), [data.history, plan])
  const q = search.trim().toLowerCase()
  const list = INGREDIENTS.filter((i) => !q || i.name.toLowerCase().includes(q) || i.aisle.toLowerCase().includes(q)).sort((a, b) => a.aisle.localeCompare(b.aisle, 'fr') || a.name.localeCompare(b.name, 'fr'))
  const inPlan = plan ? [...new Set(plan.slots.filter((s) => s.leftoverOf === undefined).map((s) => s.recipeId))] : []

  return (
    <div className="space-y-5">
      <a href="#courses" className="inline-flex items-center gap-1 text-sm text-sage-700 underline"><ArrowLeft size={15} />Liste de courses</a>
      <header><h1 className="font-display text-3xl">Budget et prix</h1>
        <p className="mt-1 text-sage-700">Les prix sont indicatifs et modifiables : saisissez les vôtres pour des estimations fidèles à votre enseigne.</p></header>

      <section className="card space-y-3 p-4">
        <label className="block"><span className="mb-1 block text-sm font-medium">Mon enseigne habituelle</span>
          <select className="field" value={store} onChange={(e) => setData({ ...data, store: e.target.value as StoreId })}>{STORES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <p className="text-xs text-sage-700">{store === 'leclerc' ? 'Base de prix Leclerc : estimation de prix courants en hypermarché, non relevée en temps réel et variable selon le magasin. ' : `Sans saisie, les prix de ${storeName(store)} sont la base indicative ajustée d’un coefficient moyen (${STORES.find((s) => s.id === store)?.coef.toString().replace('.', ',')}). Ce ne sont pas des relevés en temps réel. `}Saisissez vos prix réels ci-dessous pour les remplacer.</p>
      </section>

      <section className="card space-y-4 p-4" aria-label="Budget prévu et réel">
        <h2 className="flex items-center gap-2 font-display text-xl"><Wallet size={19} />Budget de la semaine</h2>
        {!plan ? <p className="text-sage-700">Aucun menu en cours. <a className="font-semibold text-terra-700 underline" href="#menu">Générer ma semaine</a></p> : (
          <>
            <div><div className="mb-1 flex justify-between text-sm"><span>Coût estimé du menu</span><b>{euro(planned)} sur {euro(budget)}</b></div><Bar value={planned} max={budget} over={planned > budget} /></div>
            <div><div className="mb-1 flex justify-between text-sm"><span>Dépenses réelles</span><b>{euro(real)} sur {euro(budget)}</b></div><Bar value={real} max={budget} over={real > budget} /></div>
            <ul className="grid grid-cols-3 gap-2 text-center text-sm">
              <li className="rounded-2xl bg-sage-100 p-2"><div className="font-semibold">{euro(planned)}</div><div className="text-xs text-sage-700">prévu</div></li>
              <li className="rounded-2xl bg-sage-100 p-2"><div className="font-semibold">{mine.length ? euro(real) : '—'}</div><div className="text-xs text-sage-700">réel</div></li>
              <li className={`rounded-2xl p-2 ${mine.length && real > planned ? 'bg-terra-100 text-terra-700' : 'bg-sage-100'}`}><div className="font-semibold">{mine.length ? `${real - planned > 0 ? '+' : ''}${euro(real - planned)}` : '—'}</div><div className="text-xs">écart réel / prévu</div></li>
            </ul>
            <p role="status" className={`flex items-start gap-2 text-sm ${real > budget || planned > budget ? 'text-terra-700' : 'text-sage-700'}`}>
              {real > budget || planned > budget ? <AlertTriangle size={16} className="mt-0.5 shrink-0" /> : <CheckCircle2 size={16} className="mt-0.5 shrink-0" />}
              {mine.length ? (real > budget ? `Budget dépassé de ${euro(real - budget)}.` : `Il vous reste ${euro(budget - real)} sur votre budget.`) : planned > budget ? `Le menu estimé dépasse le budget de ${euro(planned - budget)}.` : `Le menu estimé tient dans le budget, avec ${euro(budget - planned)} de marge.`}
            </p>
          </>
        )}
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="flex items-center gap-2 font-display text-xl"><Receipt size={19} />Dépenses réelles</h2>
        <div className="grid grid-cols-[1fr_7rem] gap-2 sm:grid-cols-[1fr_8rem_auto]">
          <input className="field" aria-label="Intitulé" value={label} onChange={(e) => setLabel(e.target.value)} />
          <input className="field" inputMode="decimal" aria-label="Montant en euros" placeholder="Montant €" value={amount} onChange={(e) => setAmount(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addExpense()} />
          <button className="btn-primary col-span-2 sm:col-span-1" onClick={addExpense}><Plus size={18} />Ajouter</button>
        </div>
        {err && <p role="alert" className="text-sm text-terra-700">{err}</p>}
        {mine.length > 0 && <ul className="divide-y divide-sage-100">{mine.map((e) => (
          <li key={e.id} className="flex items-center gap-3 py-2 text-sm"><span className="min-w-0 flex-1 truncate">{e.label}<span className="ml-2 text-xs text-sage-500">{new Date(e.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span></span>
            <b>{euro(e.amount)}</b><button className="rounded-full p-2 hover:bg-terra-100" aria-label={`Supprimer la dépense ${e.label}`} onClick={() => setData({ ...data, expenses: data.expenses.filter((x) => x.id !== e.id) })}><Trash2 size={16} /></button></li>))}</ul>}
      </section>

      {plan && inPlan.length > 0 && (
        <section className="card p-4"><h2 className="mb-1 font-display text-xl">Coût des recettes du menu</h2>
          <ul className="divide-y divide-sage-100">{inPlan.map((id) => { const r = byId.get(id); if (!r) return null; const i = plan.slots.findIndex((s) => s.recipeId === id && s.leftoverOf === undefined)
            return <li key={id} className="flex justify-between gap-3 py-2 text-sm"><span className="min-w-0 truncate">{r.name}</span><span className="shrink-0 text-sage-700">{euro(derive(r).costPerServing)} / portion · <b className="text-sage-900">{euro(derive(r).costPerServing * cookedPortions(plan, i))}</b></span></li> })}</ul></section>
      )}

      {planList.length > 1 || (planList.length === 1 && data.expenses.length > 0) ? (
        <section className="card p-4"><h2 className="mb-1 font-display text-xl">Semaines précédentes</h2>
          <ul className="divide-y divide-sage-100">{planList.map((p) => { const spent = data.expenses.filter((e) => e.planId === p.id).reduce((t, e) => t + e.amount, 0); const has = data.expenses.some((e) => e.planId === p.id)
            return <li key={p.id} className="flex justify-between gap-3 py-2 text-sm"><span>{new Date(p.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</span><span className="text-sage-700">prévu {euro(planCost(p, all))} · réel {has ? euro(spent) : '—'}</span></li> })}</ul>
          <p className="mt-2 text-xs text-sage-500">Le prévu est recalculé avec vos prix actuels.</p></section>
      ) : null}

      <section className="card space-y-3 p-4" aria-label="Mes prix">
        <div className="flex items-start justify-between gap-3"><div><h2 className="font-display text-xl">Mes prix, {storeName(store)}</h2>
          <p className="text-xs text-sage-700">{customCount} prix personnalisé{customCount > 1 ? 's' : ''}, enregistré{customCount > 1 ? 's' : ''} automatiquement sur cet appareil. Laissez vide pour le prix indicatif.</p></div></div>
        <div className="relative"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sage-500" /><input className="field !pl-9" type="search" aria-label="Rechercher un produit" placeholder="Rechercher un produit ou un rayon" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <ul className="divide-y divide-sage-100">
          {list.map((i) => { const own = myPrices[i.id]
            return (
              <li key={i.id} className="flex items-center gap-2 py-2 text-sm">
                <span className="min-w-0 flex-1"><span className="block truncate">{i.name}</span><span className="block text-xs text-sage-500">{i.aisle}</span></span>
                <input aria-label={`Prix de ${i.name} en ${priceUnit(i)}`} className={`w-24 rounded-xl border bg-paper px-2 py-1.5 text-right ${own !== undefined ? 'border-terra-500' : 'border-sage-300'}`} inputMode="decimal"
                  placeholder={fmtPrice(defaultPrice(i, store))} defaultValue={own !== undefined ? String(own).replace('.', ',') : ''} key={`${store}-${i.id}-${own === undefined}`} onBlur={(e) => setPrice(i.id, e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
                <span className="w-14 shrink-0 text-xs text-sage-700">{priceUnit(i)}</span>
              </li>)
          })}
        </ul>
        {list.length === 0 && <p className="text-center text-sage-700">Aucun produit trouvé.</p>}
        {customCount > 0 && (!confirm ? <button className="btn-danger" onClick={() => setConfirm(true)}><RotateCcw size={17} />Rétablir les prix indicatifs</button> : (
          <div className="rounded-2xl bg-terra-100 p-4"><p className="mb-3 text-sm text-terra-700">Vos {customCount} prix pour {storeName(store)} seront effacés.</p>
            <div className="flex gap-3"><button className="btn bg-terra-500 text-paper" onClick={() => { const p = { ...data.prices }; delete p[store]; setData({ ...data, prices: p }); setConfirm(false) }}>Rétablir</button><button className="btn-soft" onClick={() => setConfirm(false)}>Annuler</button></div></div>))}
      </section>
    </div>
  )
}
