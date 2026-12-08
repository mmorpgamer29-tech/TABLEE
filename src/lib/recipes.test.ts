import { describe, it, expect, beforeEach } from 'vitest'
import { BUILTIN_RECIPES, INGREDIENTS, INGREDIENT_BY_ID, CUISINES, CATEGORIES, derive, setPriceBook } from './recipes'
import { generatePlan, shoppingLines, MODES } from './planner'
import { buildPriceBook, defaultPrice } from './prices'
import { ALLERGENS, DEFAULT_PROFILE, DIETS } from '../types'
import leclerc from '../data/leclerc.json'

beforeEach(() => setPriceBook(null))

describe('bibliothèque de recettes', () => {
  it('contient au moins 150 recettes aux identifiants uniques', () => {
    expect(BUILTIN_RECIPES.length).toBeGreaterThanOrEqual(150)
    expect(new Set(BUILTIN_RECIPES.map((r) => r.id)).size).toBe(BUILTIN_RECIPES.length)
  })
  it('chaque recette est complète et cohérente', () => {
    for (const r of BUILTIN_RECIPES) {
      expect(r.name.length, r.id).toBeGreaterThan(3); expect(r.desc.length, r.id).toBeGreaterThan(15)
      expect(CUISINES, r.id).toContain(r.cuisine); expect(CATEGORIES, r.id).toContain(r.category)
      expect(r.servings, r.id).toBeGreaterThan(0); expect(r.prep + r.cook, r.id).toBeGreaterThan(0)
      expect(r.steps.length, r.id).toBeGreaterThanOrEqual(2); r.steps.forEach((s) => expect(s.text.length, r.id).toBeGreaterThan(5))
      expect(r.ingredients.length, r.id).toBeGreaterThanOrEqual(3)
      for (const x of r.ingredients) { expect(INGREDIENT_BY_ID.has(x.id), `${r.id}:${x.id}`).toBe(true); expect(x.qty, `${r.id}:${x.id}`).toBeGreaterThan(0) }
      const d = derive(r); expect(d.kcal, r.id).toBeGreaterThan(60); expect(d.kcal, r.id).toBeLessThan(1200); expect(d.costPerServing, r.id).toBeGreaterThan(0.2); expect(d.costPerServing, r.id).toBeLessThan(7)
    }
  })
  it('les cinq cuisines sont bien représentées', () => { for (const c of CUISINES) expect(BUILTIN_RECIPES.filter((r) => r.cuisine === c).length, c).toBeGreaterThanOrEqual(20) })
  it('les allergènes sont déduits des ingrédients (arachides, sésame, mollusques...)', () => {
    const al = (id: string) => derive(BUILTIN_RECIPES.find((r) => r.id === id)!).allergens
    expect(al('pad-thai')).toEqual(expect.arrayContaining(['arachides', 'crustacés', 'œufs', 'soja']))
    expect(al('moules-frites')).toContain('mollusques'); expect(al('houmous-assiette')).toContain('sésame')
    expect(al('minestrone')).toEqual(expect.arrayContaining(['céleri', 'gluten']))
  })
})

describe('prix de base Leclerc', () => {
  it('chaque ingrédient a un prix Leclerc, et l\'enseigne l\'utilise', () => {
    for (const i of INGREDIENTS) expect((leclerc as Record<string, number>)[i.id], i.id).toBeGreaterThan(0)
    const riz = INGREDIENT_BY_ID.get('riz')!; expect(defaultPrice(riz, 'leclerc')).toBeCloseTo(2.1, 6)
    const oeuf = INGREDIENT_BY_ID.get('oeufs')!; expect(defaultPrice(oeuf, 'leclerc')).toBeCloseTo((5.2 * 60) / 1000, 6)
  })
  it('le coût des recettes suit la base Leclerc et reste plausible', () => {
    setPriceBook(buildPriceBook('leclerc', {}))
    const r = BUILTIN_RECIPES.find((x) => x.id === 'spaghetti-bolognaise')!
    expect(derive(r).costPerServing).toBeGreaterThan(1); expect(derive(r).costPerServing).toBeLessThan(3.5)
  })
})

describe('menus avec 150 recettes', () => {
  it('aucune recette contenant un allergène exclu, pour chacun des 14 allergènes et chaque mode', () => {
    for (const a of ALLERGENS) for (const mode of MODES) {
      const { plan } = generatePlan(BUILTIN_RECIPES, { ...DEFAULT_PROFILE, allergies: [a] }, [], mode.id, 3)
      for (const s of plan.slots) expect(derive(BUILTIN_RECIPES.find((r) => r.id === s.recipeId)!).allergens, `${a}/${mode.id}`).not.toContain(a)
    }
  })
  it('chaque régime produit un menu complet, sans répétition excessive', () => {
    for (const diet of DIETS) {
      const { plan } = generatePlan(BUILTIN_RECIPES, { ...DEFAULT_PROFILE, diet }, [], 'semaine', 5)
      expect(plan.slots.length, diet).toBe(14)
      const cooked = plan.slots.filter((s) => s.leftoverOf === undefined).map((s) => s.recipeId)
      expect(new Set(cooked).size, diet).toBeGreaterThanOrEqual(cooked.length - 1)
    }
  })
  it('le mode végétarien ne contient ni viande ni poisson', () => {
    for (let seed = 1; seed <= 10; seed++) { const { plan } = generatePlan(BUILTIN_RECIPES, DEFAULT_PROFILE, [], 'vegetarien', seed); for (const s of plan.slots) expect(derive(BUILTIN_RECIPES.find((r) => r.id === s.recipeId)!).vegetarian).toBe(true) }
  })
  it('les quantités de courses sont la somme des recettes (restes non comptés deux fois)', () => {
    const { plan } = generatePlan(BUILTIN_RECIPES, { ...DEFAULT_PROFILE, adults: 3, children: 1 }, [], 'semaine', 9)
    const lines = shoppingLines(plan, BUILTIN_RECIPES); expect(lines.length).toBeGreaterThan(8)
    const id = lines[0].key.slice(4); let expected = 0
    plan.slots.forEach((s, i) => { if (s.leftoverOf !== undefined) return; const r = BUILTIN_RECIPES.find((x) => x.id === s.recipeId)!; const x = r.ingredients.find((y) => y.id === id); if (x) expected += (x.qty * plan.portions * (1 + plan.slots.filter((t) => t.leftoverOf === i).length)) / r.servings })
    expect(lines[0].qty).toBeCloseTo(expected, 6)
  })
})
