import { Ingredient, INGREDIENT_BY_ID } from './recipes'
import type { StoreId } from '../types'
import leclercRaw from '../data/leclerc.json'

/** Base de prix Leclerc (€/kg ou €/l) : estimation de prix courants en hypermarché, non relevée en temps réel. */
const LECLERC = leclercRaw as Record<string, number>

/** Coefficients appliqués à la base de prix indicative. Ce sont des ordres de grandeur, à corriger en saisissant vos propres prix. */
export const STORES: { id: StoreId; name: string; coef: number }[] = [
  { id: 'indicatif', name: 'Prix moyens indicatifs', coef: 1 },
  { id: 'leclerc', name: 'Leclerc', coef: 0.95 },
  { id: 'lidl', name: 'Lidl', coef: 0.92 },
  { id: 'carrefour', name: 'Carrefour', coef: 1.06 },
  { id: 'intermarche', name: 'Intermarché', coef: 1.02 },
  { id: 'auchan', name: 'Auchan', coef: 1 },
  { id: 'superu', name: 'Super U', coef: 1.04 }
]
export const storeName = (id: StoreId) => STORES.find((s) => s.id === id)?.name ?? 'Prix moyens indicatifs'
export const STORE_IDS = STORES.map((s) => s.id) as string[]

/** Unité de prix affichée : €/kg, €/l ou €/pièce. */
export const priceUnit = (i: Ingredient) => (i.unit === 'g' ? '€/kg' : i.unit === 'ml' ? '€/l' : '€/pièce')
/** Prix « naturel » (par kg, l ou pièce) -> prix au kg/l utilisé dans les calculs. */
export const toBase = (i: Ingredient, natural: number) => (i.unit === 'pièce' ? (natural * 1000) / i.gpu : natural)
export const fromBase = (i: Ingredient, base: number) => (i.unit === 'pièce' ? (base * i.gpu) / 1000 : base)

export function coefOf(store: StoreId) { return STORES.find((s) => s.id === store)?.coef ?? 1 }
/** Prix par défaut d'un ingrédient dans l'enseigne, sans saisie de l'utilisateur. */
export const defaultPrice = (i: Ingredient, store: StoreId) => fromBase(i, store === 'leclerc' && LECLERC[i.id] !== undefined ? LECLERC[i.id] : i.price * coefOf(store))
export const effectivePrice = (i: Ingredient, store: StoreId, prices: Record<string, Record<string, number>>) => prices[store]?.[i.id] ?? defaultPrice(i, store)

/** Carnet de prix (€/kg ou €/l) pour l'enseigne choisie. */
export function buildPriceBook(store: StoreId, prices: Record<string, Record<string, number>>): Map<string, number> {
  const m = new Map<string, number>()
  for (const [id, i] of INGREDIENT_BY_ID) m.set(id, toBase(i, effectivePrice(i, store, prices)))
  return m
}

export const fmtPrice = (n: number) => (n < 1 ? n.toFixed(3) : n.toFixed(2)).replace('.', ',')
