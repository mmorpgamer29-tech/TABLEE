import { useCallback, useEffect, useState } from 'react'
import { AppData, DEFAULT_DATA, DEFAULT_PROFILE, EMPTY_SHOPPING, Expense, PantryItem, Shopping } from './types'
import { STORE_IDS } from './lib/prices'
import type { Plan } from './lib/planner'

const KEY = 'tablee:data:v1'

const okPlan = (p: unknown): p is Plan => !!p && typeof p === 'object' && Array.isArray((p as Plan).slots) && typeof (p as Plan).id === 'string' && typeof (p as Plan).portions === 'number' && typeof (p as Plan).days === 'number'
function sanitizeShopping(s: unknown): Shopping {
  const o = (s && typeof s === 'object' ? s : {}) as Partial<Shopping>
  const arr = (a: unknown) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string') : [])
  return { checked: arr(o.checked), removed: arr(o.removed), qty: o.qty && typeof o.qty === 'object' ? o.qty : {}, notes: o.notes && typeof o.notes === 'object' ? o.notes : {}, manual: Array.isArray(o.manual) ? o.manual.filter((m) => m && typeof m.id === 'string' && typeof m.name === 'string') : EMPTY_SHOPPING.manual, stocked: arr(o.stocked) }
}

const num = (n: unknown) => typeof n === 'number' && Number.isFinite(n)
const okPantry = (p: unknown): p is PantryItem => { const x = p as PantryItem; return !!x && typeof x.id === 'string' && typeof x.name === 'string' && num(x.qty) && x.qty >= 0 && ['g', 'ml', 'pièce'].includes(x.unit) && ['placard', 'frigo', 'congelateur'].includes(x.place) && (x.expiry === undefined || typeof x.expiry === 'string') }
const okExpense = (e: unknown): e is Expense => { const x = e as Expense; return !!x && typeof x.id === 'string' && typeof x.planId === 'string' && typeof x.label === 'string' && num(x.amount) && x.amount >= 0 && typeof x.date === 'string' }
function sanitizePrices(p: unknown): AppData['prices'] {
  const out: AppData['prices'] = {}
  if (!p || typeof p !== 'object') return out
  for (const [store, m] of Object.entries(p)) {
    if (!STORE_IDS.includes(store) || !m || typeof m !== 'object') continue
    const clean: Record<string, number> = {}
    for (const [id, v] of Object.entries(m)) if (num(v) && (v as number) >= 0) clean[id] = v as number
    out[store] = clean
  }
  return out
}

export function sanitize(raw: unknown): AppData | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Partial<AppData>
  if (o.version !== 1 || !o.profile || typeof o.profile !== 'object') return null
  return {
    version: 1, onboarded: !!o.onboarded, profile: { ...DEFAULT_PROFILE, ...o.profile },
    favorites: Array.isArray(o.favorites) ? o.favorites.filter((x) => typeof x === 'string') : [],
    plan: okPlan(o.plan) ? o.plan : null,
    history: Array.isArray(o.history) ? o.history.filter(okPlan) : [],
    shopping: sanitizeShopping(o.shopping),
    store: STORE_IDS.includes(o.store as string) ? o.store! : 'indicatif', prices: sanitizePrices(o.prices),
    expenses: Array.isArray(o.expenses) ? o.expenses.filter(okExpense) : [],
    pantry: Array.isArray(o.pantry) ? o.pantry.filter(okPantry) : [], pantryInList: o.pantryInList !== false,
    customRecipes: Array.isArray(o.customRecipes) ? o.customRecipes.filter((r) => r && typeof r.id === 'string' && Array.isArray(r.ingredients) && Array.isArray(r.steps)) : []
  }
}

function load(): AppData {
  try {
    const s = localStorage.getItem(KEY)
    return (s && sanitize(JSON.parse(s))) || DEFAULT_DATA
  } catch { return DEFAULT_DATA }
}

/** Sauvegarde locale automatique à chaque modification. */
export function useAppData() {
  const [data, setData] = useState<AppData>(load)
  const [saveError, setSaveError] = useState(false)
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); setSaveError(false) } catch { setSaveError(true) }
  }, [data])
  const reset = useCallback(() => { try { localStorage.removeItem(KEY) } catch { /* ignore */ } setData(DEFAULT_DATA) }, [])
  return { data, setData, reset, saveError }
}
