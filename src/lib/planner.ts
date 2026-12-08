import { Recipe, derive, fitsProfile, INGREDIENT_BY_ID, norm, unitPrice } from './recipes'
import type { Profile } from '../types'

export type Meal = 'Déjeuner' | 'Dîner'
export type ModeId = 'semaine' | 'diners' | 'complet' | 'eco' | 'rapide' | 'familial' | 'equilibre' | 'vegetarien'
export const MODES: { id: ModeId; label: string; desc: string }[] = [
  { id: 'semaine', label: 'Semaine complète', desc: 'Selon votre profil' },
  { id: 'diners', label: '7 dîners', desc: 'Un dîner par soir' },
  { id: 'complet', label: 'Déjeuners et dîners', desc: 'Deux repas par jour' },
  { id: 'eco', label: 'Économique', desc: 'Recettes les moins chères' },
  { id: 'rapide', label: 'Rapide', desc: '30 minutes ou moins' },
  { id: 'familial', label: 'Familial', desc: 'Plats simples et copieux' },
  { id: 'equilibre', label: 'Équilibré', desc: 'Calories et protéines mesurées' },
  { id: 'vegetarien', label: 'Végétarien', desc: 'Sans viande ni poisson' }
]
export interface Slot { day: number; meal: Meal; recipeId: string; leftoverOf?: number }
export interface Plan { id: string; createdAt: string; mode: ModeId; seed: number; days: number; meals: Meal[]; portions: number; slots: Slot[] }
export interface Result { plan: Plan; warnings: string[] }

const RANK = { facile: 0, moyen: 1, avancé: 2 }
const MAIN = ['Plat principal', 'Salade', 'Soupe']
const REUSE = ['persil', 'basilic', 'coriandre', 'citron', 'creme', 'feta', 'chevre', 'mozzarella', 'gingembre', 'laitcoco', 'tomatesconc', 'poischiches', 'parmesan']
const NOT_VEG = ['oignon', 'ail', 'citron', 'basilic', 'persil', 'coriandre', 'gingembre']

export const householdPortions = (p: Profile) => Math.max(1, Math.round(p.adults + 0.6 * p.children))
export function shape(p: Profile, mode: ModeId): { days: number; meals: Meal[] } {
  if (mode === 'diners') return { days: 7, meals: ['Dîner'] }
  if (mode === 'complet') return { days: p.days, meals: ['Déjeuner', 'Dîner'] }
  return { days: p.days, meals: p.mealsPerDay >= 2 ? ['Déjeuner', 'Dîner'] : ['Dîner'] }
}

function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const proteinKey = (r: Recipe) => {
  for (const x of r.ingredients) { const k = INGREDIENT_BY_ID.get(x.id)?.kind; if (k === 'meat' || k === 'fish') return x.id }
  if (r.ingredients.some((x) => x.id === 'oeufs' && x.qty >= 3)) return 'oeufs'
  return r.ingredients.some((x) => ['poischiches', 'lentilles', 'haricotsrouges'].includes(x.id)) ? 'legumineuses' : 'vegetal'
}
const vegSet = (r: Recipe) => new Set(r.ingredients.filter((x) => INGREDIENT_BY_ID.get(x.id)?.aisle === 'Fruits et légumes' && !NOT_VEG.includes(x.id)).map((x) => x.id))

function modeOk(r: Recipe, mode: ModeId, p: Profile): boolean {
  const d = derive(r)
  switch (mode) {
    case 'eco': return d.costPerServing <= 1.8
    case 'rapide': return d.total <= 30
    case 'familial': return r.category === 'Plat principal' && r.difficulty === 'facile'
    case 'equilibre': return d.kcal >= 350 && d.kcal <= 650 && d.protein >= 14
    case 'vegetarien': return d.vegetarian
    default: return p.diet !== undefined
  }
}

export function candidatePool(all: Recipe[], p: Profile, mode: ModeId): { pool: Recipe[]; warnings: string[] } {
  const base = all.filter((r) => MAIN.includes(r.category) && fitsProfile(r, p) && r.equipment.every((e) => p.equipment.includes(e)))
  const soft = base.filter((r) => r.prep <= p.maxPrepMinutes && RANK[r.difficulty] <= RANK[p.difficulty])
  const tries: [Recipe[], string][] = [
    [soft.filter((r) => modeOk(r, mode, p)), ''],
    [base.filter((r) => modeOk(r, mode, p)), 'Le temps de préparation ou la difficulté maximum ont été assouplis faute de recettes compatibles.'],
    [soft, 'Le mode choisi n’a pas assez de recettes compatibles : il a été assoupli.'],
    [base, 'Peu de recettes compatibles : temps, difficulté et mode ont été assouplis (allergies et régime restent respectés).']
  ]
  for (const [pool, w] of tries) if (pool.length >= 4) return { pool, warnings: w ? [w] : [] }
  const best = tries.map((t) => t[0]).sort((a, b) => b.length - a.length)[0]
  return { pool: best, warnings: best.length ? ['Très peu de recettes compatibles avec votre profil : des répétitions sont inévitables.'] : ['Aucune recette compatible avec votre profil. Vérifiez vos équipements, allergies et régime.'] }
}

interface State { used: Map<string, number>; recent: Recipe[]; taken: Set<string> }
interface Ctx { mode: ModeId; target: number; portions: number; favIds: string[]; favNames: string[]; boost: Set<string> }

function score(r: Recipe, s: State, c: Ctx, meal: Meal, rnd: () => number): number {
  const d = derive(r); const prev = s.recent[s.recent.length - 1]
  let v = rnd()
  v -= 6 * (s.used.get(r.id) ?? 0)
  if (prev && prev.cuisine === r.cuisine) v -= 1.5
  else if (s.recent.some((x) => x.cuisine === r.cuisine)) v -= 0.7
  const pk = proteinKey(r)
  if (prev && proteinKey(prev) === pk) v -= 2
  v -= 0.8 * s.recent.filter((x) => proteinKey(x) === pk).length
  const veg = vegSet(r)
  for (const x of s.recent.slice(-2)) for (const id of vegSet(x)) if (veg.has(id)) v -= 0.5
  v += Math.min(2, 0.5 * r.ingredients.filter((x) => REUSE.includes(x.id) && s.taken.has(x.id)).length)
  // Produits du garde-manger à consommer vite : on privilégie les recettes qui les utilisent.
  v += Math.min(2.4, 0.8 * r.ingredients.filter((x) => c.boost.has(x.id)).length)
  if (c.favIds.includes(r.id)) v += 1.5
  if (r.ingredients.some((x) => c.favNames.some((f) => norm(INGREDIENT_BY_ID.get(x.id)?.name ?? '').includes(f)))) v += 1
  if (c.mode === 'eco') v -= d.costPerServing * 1.2
  if (c.mode === 'rapide') v -= d.total / 30
  const cost = d.costPerServing * c.portions
  if (cost > c.target * 1.3) v -= cost - c.target; else v += Math.min(0.6, (c.target - cost) * 0.2)
  if (meal === 'Déjeuner') v += (d.total <= 30 ? 0.8 : 0) + (r.category !== 'Plat principal' ? 0.5 : 0)
  else if (r.category === 'Plat principal') v += 0.5
  return v
}

const push = (s: State, r: Recipe) => { s.used.set(r.id, (s.used.get(r.id) ?? 0) + 1); s.recent = [...s.recent.slice(-2), r]; r.ingredients.forEach((x) => s.taken.add(x.id)) }
const ctxFor = (p: Profile, mode: ModeId, cooked: number, portions: number, favIds: string[], boost: string[] = []): Ctx => ({
  mode, portions, favIds, boost: new Set(boost), favNames: p.favorites.map(norm).filter(Boolean), target: p.weeklyBudget / Math.max(1, cooked)
})
const best = (pool: Recipe[], s: State, c: Ctx, meal: Meal, rnd: () => number, ok: (r: Recipe) => boolean = () => true) => {
  let top: Recipe | null = null, topScore = -Infinity
  for (const r of pool) { if (!ok(r)) continue; const v = score(r, s, c, meal, rnd); if (v > topScore) { top = r; topScore = v } }
  return top
}
const recipeMap = (all: Recipe[]) => new Map(all.map((r) => [r.id, r]))
export const cookedPortions = (plan: Plan, i: number) => plan.portions * (1 + plan.slots.filter((s) => s.leftoverOf === i).length)

export function planCost(plan: Plan, all: Recipe[]): number {
  const m = recipeMap(all)
  return plan.slots.reduce((t, s, i) => { const r = m.get(s.recipeId); return s.leftoverOf !== undefined || !r ? t : t + derive(r).costPerServing * cookedPortions(plan, i) }, 0)
}
export function planKcalPerDay(plan: Plan, all: Recipe[]): number {
  const m = recipeMap(all)
  return Math.round(plan.slots.reduce((t, s) => t + (m.get(s.recipeId) ? derive(m.get(s.recipeId)!).kcal : 0), 0) / Math.max(1, plan.days))
}

export function generatePlan(all: Recipe[], p: Profile, favIds: string[], mode: ModeId, seed = Math.floor(Math.random() * 2 ** 31), boost: string[] = []): Result {
  const { days, meals } = shape(p, mode); const portions = householdPortions(p)
  const { pool, warnings } = candidatePool(all, p, mode)
  const plan: Plan = { id: `plan-${Date.now()}`, createdAt: new Date().toISOString(), mode, seed, days, meals, portions, slots: [] }
  if (!pool.length) return { plan, warnings }
  const rnd = rng(seed); const m = recipeMap(all); const st: State = { used: new Map(), recent: [], taken: new Set() }
  const withLeft = meals.length === 2
  const totalSlots = days * meals.length; const leftovers = withLeft ? Array.from({ length: days }, (_, d) => d).filter((d) => d % 3 === 1).length : 0
  const c = ctxFor(p, mode, totalSlots - leftovers, portions, favIds, boost)
  for (let d = 0; d < days; d++) for (const meal of meals) {
    const prevDinner = plan.slots.length - 1
    const src = withLeft && meal === 'Déjeuner' && d % 3 === 1 ? m.get(plan.slots[prevDinner]?.recipeId) : undefined
    if (src && src.category !== 'Salade' && plan.slots[prevDinner].leftoverOf === undefined) { plan.slots.push({ day: d, meal, recipeId: src.id, leftoverOf: prevDinner }); continue }
    const r = best(pool, st, c, meal, rnd)!
    plan.slots.push({ day: d, meal, recipeId: r.id }); push(st, r)
  }
  // Respect du budget : on remplace les repas les plus chers par des alternatives moins chères.
  for (let n = 0; n < 40 && planCost(plan, all) > p.weeklyBudget; n++) {
    const idx = plan.slots.map((s, i) => i).filter((i) => plan.slots[i].leftoverOf === undefined)
      .sort((a, b) => derive(m.get(plan.slots[b].recipeId)!).costPerServing - derive(m.get(plan.slots[a].recipeId)!).costPerServing)[0]
    const cur = m.get(plan.slots[idx].recipeId)!
    const inPlan = new Set(plan.slots.map((s) => s.recipeId))
    const alt = pool.filter((r) => !inPlan.has(r.id) && derive(r).costPerServing < derive(cur).costPerServing).sort((a, b) => derive(a).costPerServing - derive(b).costPerServing).pop()
    if (!alt) break
    swap(plan, idx, alt.id)
  }
  if (planCost(plan, all) > p.weeklyBudget) warnings.push('Le budget est dépassé : aucune alternative moins chère n’est disponible avec votre profil.')
  if (p.mealsPerDay > 2 && mode !== 'diners') warnings.push('Seuls les déjeuners et dîners sont planifiés : il n’y a pas encore de recettes de petit-déjeuner ou de collation.')
  return { plan, warnings }
}

function swap(plan: Plan, idx: number, recipeId: string) {
  plan.slots[idx] = { day: plan.slots[idx].day, meal: plan.slots[idx].meal, recipeId }
  plan.slots.forEach((s) => { if (s.leftoverOf === idx) s.recipeId = recipeId })
}

/** Remplace un seul repas ; les autres ne changent pas (sauf les restes qui en dépendent). */
export function replaceSlot(plan: Plan, idx: number, all: Recipe[], p: Profile, favIds: string[], boost: string[] = []): Plan | null {
  const { pool } = candidatePool(all, p, plan.mode); const m = recipeMap(all)
  const next: Plan = { ...plan, slots: plan.slots.map((s) => ({ ...s })) }
  const slot = next.slots[idx]
  const inPlan = new Set(next.slots.map((s) => s.recipeId))
  const st: State = { used: new Map(), recent: [], taken: new Set() }
  next.slots.forEach((s, i) => { const r = m.get(s.recipeId); if (r && i !== idx && s.leftoverOf === undefined) { st.used.set(r.id, (st.used.get(r.id) ?? 0) + 1); r.ingredients.forEach((x) => st.taken.add(x.id)); if (i < idx) st.recent = [...st.recent.slice(-2), r] } })
  const cooked = next.slots.filter((s) => s.leftoverOf === undefined).length
  const c = ctxFor(p, plan.mode, cooked, plan.portions, favIds, boost); const rnd = rng(Math.floor(Math.random() * 2 ** 31))
  const r = best(pool, st, c, slot.meal, rnd, (x) => x.id !== slot.recipeId && !inPlan.has(x.id)) ?? best(pool, st, c, slot.meal, rnd, (x) => x.id !== slot.recipeId)
  if (!r) return null
  swap(next, idx, r.id)
  return next
}

export interface Line { key: string; name: string; aisle: string; unit: string; qty: number; price: number }
export const AISLES = ['Fruits et légumes', 'Viandes et poissons', 'Produits laitiers', 'Épicerie', 'Surgelés', 'Boulangerie', 'Boissons', 'Divers']

/** Additionne les ingrédients identiques de tous les repas cuisinés (les restes ne comptent pas deux fois). */
export function shoppingLines(plan: Plan, all: Recipe[]): Line[] {
  const m = recipeMap(all); const acc = new Map<string, number>()
  plan.slots.forEach((s, i) => {
    const r = m.get(s.recipeId); if (!r || s.leftoverOf !== undefined) return
    const k = cookedPortions(plan, i) / r.servings
    for (const x of r.ingredients) acc.set(x.id, (acc.get(x.id) ?? 0) + x.qty * k)
  })
  return [...acc].flatMap(([id, qty]) => {
    const i = INGREDIENT_BY_ID.get(id); if (!i) return []
    return [{ key: `ing:${id}`, name: i.name, aisle: i.aisle, unit: i.unit, qty, price: unitPrice(id) * (i.unit === 'pièce' ? i.gpu / 1000 : 1 / 1000) }]
  }).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}
