import { describe, it, expect, beforeEach } from 'vitest'
import { BUILTIN_RECIPES, derive, setPriceBook, INGREDIENT_BY_ID } from './recipes'
import { generatePlan, shoppingLines, planCost } from './planner'
import { buildPriceBook, toBase, STORES } from './prices'
import { addPantryItem, daysLeft, deductRecipe, expiringIds, statusOf, stockByIngredient, suggestRecipes, matchIngredient } from './pantry'
import { stepIngredients } from '../components/CookMode'
import { sanitize } from '../storage'
import { DEFAULT_DATA, DEFAULT_PROFILE, type AppData, type PantryItem } from '../types'

const ratatouille = BUILTIN_RECIPES.find((r) => r.id === 'ratatouille')!
beforeEach(() => setPriceBook(null))

describe('prix et budget', () => {
  it('un prix saisi change le coût de la recette et de la liste de courses', () => {
    const before = derive(ratatouille).costPerServing
    const book = buildPriceBook('indicatif', { indicatif: { riz: 4.8 } })   // riz : 2,4 → 4,8 €/kg
    setPriceBook(book)
    const after = derive(ratatouille).costPerServing
    expect(after - before).toBeCloseTo((280 / 1000) * 2.4 / ratatouille.servings, 6)
    const plan = generatePlan(BUILTIN_RECIPES, DEFAULT_PROFILE, [], 'semaine', 7).plan
    const riz = shoppingLines(plan, BUILTIN_RECIPES).find((l) => l.key === 'ing:riz')
    if (riz) expect(riz.price).toBeCloseTo(4.8 / 1000, 8)
  })
  it('prix à la pièce : conversion €/pièce ↔ €/kg', () => {
    const oeuf = INGREDIENT_BY_ID.get('oeufs')!
    expect(toBase(oeuf, 0.3)).toBeCloseTo(5, 6)   // 0,30 € l'œuf (60 g) = 5 €/kg
  })
  it('les enseignes changent les coûts, Lidl moins cher que Carrefour', () => {
    setPriceBook(buildPriceBook('lidl', {})); const lidl = derive(ratatouille).costPerServing
    setPriceBook(buildPriceBook('carrefour', {})); const carrefour = derive(ratatouille).costPerServing
    expect(lidl).toBeLessThan(carrefour); expect(STORES.map((s) => s.name)).toEqual(expect.arrayContaining(['Leclerc', 'Lidl', 'Carrefour', 'Intermarché', 'Auchan', 'Super U']))
  })
  it('le coût du menu suit les prix et reste cohérent avec la liste de courses', () => {
    const plan = generatePlan(BUILTIN_RECIPES, DEFAULT_PROFILE, [], 'semaine', 11).plan
    const lines = shoppingLines(plan, BUILTIN_RECIPES).reduce((t, l) => t + l.qty * l.price, 0)
    expect(lines).toBeCloseTo(planCost(plan, BUILTIN_RECIPES), 4)
  })
})

describe('garde-manger', () => {
  const now = new Date(2026, 11, 7)
  const item = (p: Partial<PantryItem>): PantryItem => ({ id: Math.random().toString(), name: 'x', qty: 1, unit: 'g', place: 'placard', ...p })
  it('dates : périmé, bientôt, ok', () => {
    expect(daysLeft('2026-12-07', now)).toBe(0); expect(daysLeft('2026-12-05', now)).toBe(-2)
    expect(statusOf(item({ expiry: '2026-12-06' }), now)).toBe('expired')
    expect(statusOf(item({ expiry: '2026-12-10' }), now)).toBe('soon')
    expect(statusOf(item({ expiry: '2026-12-11' }), now)).toBe('ok')
    expect(statusOf(item({}), now)).toBe('none')
  })
  it('les produits périmés ne comptent pas dans le stock', () => {
    const p = [item({ ingredientId: 'riz', qty: 500, expiry: '2026-12-01' }), item({ ingredientId: 'riz', qty: 200 })]
    expect(stockByIngredient(p, now).get('riz')).toBe(200)
  })
  it('déduction d’une recette : quantités mises à l’échelle, périssable d’abord, lignes vides retirées', () => {
    const p: PantryItem[] = [
      item({ id: 'a', ingredientId: 'riz', qty: 100, expiry: '2026-12-09' }),
      item({ id: 'b', ingredientId: 'riz', qty: 1000 }),
      item({ id: 'c', ingredientId: 'courgette', qty: 100 })
    ]
    const res = deductRecipe(p, ratatouille, 8, now)            // 8 portions = x2 → 560 g de riz, 800 g de courgettes
    expect(res.pantry.find((x) => x.id === 'a')).toBeUndefined() // la ligne qui périme est vidée en premier
    expect(res.pantry.find((x) => x.id === 'b')!.qty).toBeCloseTo(540, 6)
    expect(res.short).toContain('courgette')
    expect(res.pantry.find((x) => x.id === 'c')).toBeUndefined()
  })
  it('ajout fusionné et reconnaissance des noms', () => {
    const a = addPantryItem([], { name: 'riz', ingredientId: 'riz', qty: 100, unit: 'g', place: 'placard' })
    expect(addPantryItem(a, { name: 'riz', ingredientId: 'riz', qty: 50, unit: 'g', place: 'placard' })[0].qty).toBe(150)
    expect(matchIngredient('Riz')).toBe('riz'); expect(matchIngredient('Pâtes')).toBe('pates'); expect(matchIngredient('zzz')).toBeUndefined()
  })
  it('suggestions : respectent les allergies et mettent en avant les produits à consommer', () => {
    const p = [item({ ingredientId: 'poulet', qty: 800, expiry: '2026-12-09' }), item({ ingredientId: 'riz', qty: 500 })]
    const s = suggestRecipes(p, BUILTIN_RECIPES, DEFAULT_PROFILE, now)
    expect(s.length).toBeGreaterThan(0); expect(s[0].have + s[0].partial).toBeGreaterThan(0)
    const allergic = suggestRecipes(p, BUILTIN_RECIPES, { ...DEFAULT_PROFILE, allergies: ['gluten', 'lait', 'œufs', 'soja'] }, now)
    for (const x of allergic) expect(derive(x.recipe).allergens.some((a) => ['gluten', 'lait', 'œufs', 'soja'].includes(a))).toBe(false)
  })
  it('le générateur privilégie les ingrédients à consommer vite', () => {
    const count = (boost: string[]) => { let n = 0; for (let seed = 1; seed <= 30; seed++) n += generatePlan(BUILTIN_RECIPES, { ...DEFAULT_PROFILE, weeklyBudget: 200 }, [], 'semaine', seed, boost).plan.slots.filter((s) => BUILTIN_RECIPES.find((r) => r.id === s.recipeId)!.ingredients.some((i) => i.id === 'saumon')).length; return n }
    expect(count(['saumon'])).toBeGreaterThan(count([]))
    expect(expiringIds([item({ ingredientId: 'riz', expiry: '2026-12-08' })], now)).toEqual(['riz'])
  })
})

describe('mode cuisine', () => {
  it('repère les ingrédients cités dans une étape', () => {
    const ids = stepIngredients(ratatouille, 'Faire revenir oignons et ail dans l’huile d’olive').map((x) => x.id)
    expect(ids).toEqual(expect.arrayContaining(['oignon', 'ail', 'huile']))
    expect(ids).not.toContain('riz')
  })
})

describe('sauvegarde et restauration', () => {
  it('aller-retour export/import complet', () => {
    const d: AppData = { ...DEFAULT_DATA, onboarded: true, store: 'lidl', prices: { lidl: { riz: 3 } }, pantryInList: false,
      pantry: [{ id: 'p1', name: 'riz', ingredientId: 'riz', qty: 500, unit: 'g', place: 'frigo', expiry: '2027-01-01' }],
      expenses: [{ id: 'e1', planId: 'plan-1', label: 'Courses', amount: 42.5, date: '2026-12-07T10:00:00Z' }] }
    expect(sanitize(JSON.parse(JSON.stringify(d)))).toEqual(d)
  })
  it('une ancienne sauvegarde (étape 3) reste lisible, les données invalides sont écartées', () => {
    const { store, prices, expenses, pantry, pantryInList, ...old } = DEFAULT_DATA; void store; void prices; void expenses; void pantry; void pantryInList
    const r = sanitize(old)!; expect(r.pantry).toEqual([]); expect(r.store).toBe('indicatif'); expect(r.pantryInList).toBe(true)
    const bad = sanitize({ ...DEFAULT_DATA, store: 'inconnu', prices: { lidl: { riz: -1, ail: 'x', oignon: 2 }, faux: { riz: 1 } }, pantry: [{ id: 1 }, { id: 'ok', name: 'a', qty: 1, unit: 'g', place: 'frigo' }], expenses: [{ amount: 'x' }] })!
    expect(bad.store).toBe('indicatif'); expect(bad.prices).toEqual({ lidl: { oignon: 2 } }); expect(bad.pantry).toHaveLength(1); expect(bad.expenses).toEqual([])
  })
})

describe('allergies et menus (non-régression)', () => {
  it('aucun repas ne contient un allergène exclu, quel que soit le mode', () => {
    for (const mode of ['semaine', 'eco', 'rapide', 'familial', 'equilibre', 'vegetarien'] as const) for (let seed = 1; seed <= 5; seed++) {
      const p = { ...DEFAULT_PROFILE, allergies: ['arachides', 'lait'] }
      const { plan } = generatePlan(BUILTIN_RECIPES, p, [], mode, seed)
      for (const s of plan.slots) expect(derive(BUILTIN_RECIPES.find((r) => r.id === s.recipeId)!).allergens).not.toEqual(expect.arrayContaining(['lait']))
    }
  })
})
