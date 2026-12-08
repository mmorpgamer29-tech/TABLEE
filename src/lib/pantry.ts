import { Recipe, INGREDIENTS, INGREDIENT_BY_ID, derive, fitsProfile, norm } from './recipes'
import { householdPortions } from './planner'
import type { AppData, PantryItem, Place, Profile, Unit } from '../types'

export const PLACES: { id: Place; label: string }[] = [
  { id: 'placard', label: 'Placard' },
  { id: 'frigo', label: 'Réfrigérateur' },
  { id: 'congelateur', label: 'Congélateur' }
]
export const SOON_DAYS = 3
export const FREEZE_MONTHS = 3
export const THAW_DAYS = 2

const pad = (n: number) => String(n).padStart(2, '0')
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const addDays = (d: Date, n: number) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x }
export const addMonths = (d: Date, n: number) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setMonth(x.getMonth() + n); return x }
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }

/** Jours restants avant la date (négatif si périmé), null sans date. */
export function daysLeft(expiry: string | undefined, now = new Date()): number | null {
  if (!expiry || !/^\d{4}-\d{2}-\d{2}$/.test(expiry)) return null
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((parse(expiry).getTime() - t.getTime()) / 86400000)
}
export type Status = 'expired' | 'soon' | 'ok' | 'none'
export function statusOf(item: PantryItem, now = new Date()): Status {
  const d = daysLeft(item.expiry, now)
  if (d === null) return 'none'
  return d < 0 ? 'expired' : d <= SOON_DAYS ? 'soon' : 'ok'
}

/** Retrouve un ingrédient de la base à partir d'un nom saisi librement. */
export function matchIngredient(name: string): string | undefined {
  const n = norm(name); if (n.length < 3) return undefined
  const exact = INGREDIENTS.find((i) => norm(i.name) === n || i.id === n); if (exact) return exact.id
  return INGREDIENTS.find((i) => { const x = norm(i.name); return x.includes(n) || (x.length >= 4 && n.includes(x)) })?.id
}

/** Convertit une saisie (kg, l...) en unité de base g, ml ou pièce. */
export function toBaseUnit(qty: number, unit: string): { qty: number; unit: Unit } {
  if (unit === 'kg') return { qty: qty * 1000, unit: 'g' }
  if (unit === 'l') return { qty: qty * 1000, unit: 'ml' }
  return { qty, unit: unit === 'ml' || unit === 'g' ? unit : 'pièce' }
}
export function fmtQty(qty: number, unit: Unit): string {
  if (unit === 'pièce') return `${Math.round(qty * 10) / 10} pièce${qty >= 2 ? 's' : ''}`
  if (qty >= 1000) return `${Math.round(qty / 10) / 100} ${unit === 'g' ? 'kg' : 'l'}`
  return `${Math.round(qty * 10) / 10} ${unit}`
}

/** Stock utilisable (hors périmés) par ingrédient. */
export function stockByIngredient(pantry: PantryItem[], now = new Date()): Map<string, number> {
  const m = new Map<string, number>()
  for (const p of pantry) {
    if (!p.ingredientId || statusOf(p, now) === 'expired') continue
    const i = INGREDIENT_BY_ID.get(p.ingredientId); if (!i || i.unit !== p.unit) continue
    m.set(p.ingredientId, (m.get(p.ingredientId) ?? 0) + p.qty)
  }
  return m
}

/** Ingrédients à consommer vite (bientôt périmés), pour orienter le générateur de menus. */
export function expiringIds(pantry: PantryItem[], now = new Date()): string[] {
  return [...new Set(pantry.filter((p) => p.ingredientId && statusOf(p, now) === 'soon').map((p) => p.ingredientId!))]
}

/** Ajoute un produit ; fusionne avec une ligne identique (même produit, lieu et date). */
export function addPantryItem(pantry: PantryItem[], item: Omit<PantryItem, 'id'>): PantryItem[] {
  const same = pantry.find((p) => p.ingredientId && p.ingredientId === item.ingredientId && p.place === item.place && p.expiry === item.expiry && p.unit === item.unit)
  if (same) return pantry.map((p) => (p === same ? { ...p, qty: p.qty + item.qty } : p))
  return [...pantry, { ...item, id: `p-${Date.now()}-${Math.floor(Math.random() * 1e6)}` }]
}

export interface Used { name: string; qty: number; unit: Unit }
/** Retire d'un stock les ingrédients d'une recette (les produits qui périment en premier sont utilisés d'abord). */
export function deductRecipe(pantry: PantryItem[], r: Recipe, portions: number, now = new Date()): { pantry: PantryItem[]; used: Used[]; short: string[] } {
  let next = pantry.map((p) => ({ ...p })); const used: Used[] = []; const short: string[] = []
  const k = portions / r.servings
  for (const { id, qty } of r.ingredients) {
    const ing = INGREDIENT_BY_ID.get(id); if (!ing) continue
    let need = qty * k; let took = 0
    const lines = next.filter((p) => p.ingredientId === id && p.unit === ing.unit && statusOf(p, now) !== 'expired')
      .sort((a, b) => (a.expiry ?? '9999').localeCompare(b.expiry ?? '9999'))
    for (const l of lines) { if (need <= 1e-9) break; const t = Math.min(l.qty, need); l.qty -= t; need -= t; took += t }
    if (took > 0) used.push({ name: ing.name, qty: took, unit: ing.unit })
    if (need > 1e-6 && took > 0) short.push(ing.name)
  }
  next = next.filter((p) => p.qty > 1e-6)
  return { pantry: next, used, short }
}

export function deductFromPantry(data: AppData, r: Recipe, portions: number): { data: AppData; summary: string } {
  const res = deductRecipe(data.pantry, r, portions)
  if (!res.used.length) return { data, summary: 'Aucun ingrédient de cette recette n’était dans votre garde-manger : rien n’a été retiré.' }
  const list = res.used.map((u) => `${u.name} (${fmtQty(u.qty, u.unit)})`).join(', ')
  const short = res.short.length ? ` Stock insuffisant pour : ${res.short.join(', ')}.` : ''
  return { data: { ...data, pantry: res.pantry }, summary: `Retiré du garde-manger : ${list}.${short}` }
}

export interface Suggestion { recipe: Recipe; have: number; partial: number; total: number; missing: string[]; urgent: string[]; score: number }
/** Recettes réalisables avec le stock, celles qui utilisent des produits bientôt périmés passent en premier. */
export function suggestRecipes(pantry: PantryItem[], all: Recipe[], profile: Profile, now = new Date()): Suggestion[] {
  const stock = stockByIngredient(pantry, now); const urgent = new Set(expiringIds(pantry, now))
  const portions = householdPortions(profile); const out: Suggestion[] = []
  for (const r of all) {
    if (r.category === 'Dessert' || !fitsProfile(r, profile)) continue
    let have = 0, partial = 0; const missing: string[] = []; const urg: string[] = []
    for (const { id, qty } of r.ingredients) {
      const ing = INGREDIENT_BY_ID.get(id); if (!ing) continue
      const need = (qty * portions) / r.servings; const s = stock.get(id) ?? 0
      if (s >= need - 1e-9) have++; else if (s > 0) partial++; else missing.push(ing.name)
      if (s > 0 && urgent.has(id)) urg.push(ing.name)
    }
    if (have + partial === 0) continue
    const total = r.ingredients.length
    out.push({ recipe: r, have, partial, total, missing, urgent: urg, score: (have + 0.5 * partial) / total + 0.3 * urg.length })
  }
  return out.sort((a, b) => b.score - a.score || derive(a.recipe).costPerServing - derive(b.recipe).costPerServing)
}
