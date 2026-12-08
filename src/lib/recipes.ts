import ingredientsRaw from '../data/ingredients.json'
import recipesRaw from '../data/recipes.json'
import type { Difficulty, Profile } from '../types'

export interface Ingredient {
  id: string; name: string; aisle: string; unit: 'g' | 'ml' | 'pièce'; gpu: number
  kcal: number; p: number; c: number; f: number; price: number; allergens: string[]; kind: 'meat' | 'fish' | 'animal' | 'plant'
}
export interface Step { text: string; timer?: number }
export interface Recipe {
  id: string; name: string; cuisine: string; category: string; desc: string
  prep: number; cook: number; difficulty: Difficulty; servings: number; equipment: string[]
  ingredients: { id: string; qty: number }[]; steps: Step[]; custom?: boolean
}
export interface Derived {
  allergens: string[]; vegetarian: boolean; vegan: boolean; pescatarian: boolean; glutenFree: boolean
  kcal: number; protein: number; carbs: number; fat: number; costPerServing: number; total: number; tags: string[]
}

export const INGREDIENTS = ingredientsRaw as Ingredient[]
export const INGREDIENT_BY_ID = new Map(INGREDIENTS.map((i) => [i.id, i]))
export const BUILTIN_RECIPES = recipesRaw as Recipe[]
export const CUISINES = ['Française', 'Italienne', 'Asiatique', 'Méditerranéenne', 'Internationale']
export const CATEGORIES = ['Plat principal', 'Entrée', 'Soupe', 'Salade', 'Dessert']

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
const grams = (id: string, qty: number) => { const i = INGREDIENT_BY_ID.get(id); return !i ? 0 : i.unit === 'pièce' ? qty * i.gpu : qty }

/** Carnet de prix en vigueur (€/kg ou €/l) : celui de l'enseigne choisie, avec les prix saisis par l'utilisateur. */
let priceBook: Map<string, number> | null = null
let priceVersion = 0
export function setPriceBook(m: Map<string, number> | null) { priceBook = m; priceVersion++ }
export const unitPrice = (id: string) => priceBook?.get(id) ?? INGREDIENT_BY_ID.get(id)?.price ?? 0

const cache = new WeakMap<Recipe, { v: number; d: Derived }>()
export function derive(r: Recipe): Derived {
  const hit = cache.get(r); if (hit && hit.v === priceVersion) return hit.d
  let kcal = 0, p = 0, c = 0, f = 0, cost = 0
  const al = new Set<string>(); const kinds = new Set<string>()
  for (const { id, qty } of r.ingredients) {
    const i = INGREDIENT_BY_ID.get(id); if (!i) continue
    const g = grams(id, qty)
    kcal += g / 100 * i.kcal; p += g / 100 * i.p; c += g / 100 * i.c; f += g / 100 * i.f; cost += g / 1000 * unitPrice(id)
    i.allergens.forEach((a) => al.add(a)); kinds.add(i.kind)
  }
  const s = Math.max(1, r.servings), total = r.prep + r.cook
  const costPerServing = cost / s
  const vegetarian = !kinds.has('meat') && !kinds.has('fish')
  const tags: string[] = []
  if (total <= 30) tags.push('rapide')
  if (costPerServing <= 1.8) tags.push('économique')
  if (vegetarian) tags.push('végétarien')
  const d: Derived = {
    allergens: [...al].sort(), vegetarian, vegan: vegetarian && !kinds.has('animal'), pescatarian: !kinds.has('meat'), glutenFree: !al.has('gluten'),
    kcal: Math.round(kcal / s), protein: Math.round(p / s), carbs: Math.round(c / s), fat: Math.round(f / s), costPerServing, total, tags
  }
  cache.set(r, { v: priceVersion, d }); return d
}

/** Vrai si la recette respecte allergies (exclusion stricte), régime et aliments détestés du profil. */
export function fitsProfile(r: Recipe, pr: Profile): boolean {
  const d = derive(r)
  const names = r.ingredients.map((x) => norm(INGREDIENT_BY_ID.get(x.id)?.name ?? x.id))
  for (const a of pr.allergies) {
    const n = norm(a)
    if (d.allergens.some((x) => norm(x) === n) || names.some((nm) => nm.includes(n))) return false
  }
  for (const a of pr.dislikes) { const n = norm(a); if (names.some((nm) => nm.includes(n)) || norm(r.name).includes(n)) return false }
  if (pr.diet === 'végétarien' && !d.vegetarian) return false
  if (pr.diet === 'végétalien' && !d.vegan) return false
  if (pr.diet === 'pescétarien' && !d.pescatarian) return false
  if (pr.diet === 'sans gluten' && !d.glutenFree) return false
  return true
}

export function formatQty(id: string, qty: number): string {
  const i = INGREDIENT_BY_ID.get(id); if (!i) return String(qty)
  if (i.unit === 'pièce') {
    const q = Math.round(qty * 2) / 2
    return `${String(q).replace('.5', '½').replace(/^0½$/, '½')}`
  }
  if (qty >= 1000) return `${Math.round(qty / 10) / 100} ${i.unit === 'g' ? 'kg' : 'l'}`
  return `${qty >= 50 ? Math.round(qty / 5) * 5 : Math.round(qty * 10) / 10} ${i.unit}`
}
export const euro = (n: number) => `${n.toFixed(2).replace('.', ',')} €`
