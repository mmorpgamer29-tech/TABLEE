export type Difficulty = 'facile' | 'moyen' | 'avancé'
export type Diet = 'omnivore' | 'végétarien' | 'végétalien' | 'pescétarien' | 'sans gluten'

export interface Profile {
  adults: number
  children: number
  mealsPerDay: number
  days: number
  weeklyBudget: number
  maxPrepMinutes: number
  difficulty: Difficulty
  diet: Diet
  allergies: string[]   // exclusions strictes
  dislikes: string[]
  favorites: string[]
  equipment: string[]
  portions: number
}

export type StoreId = 'indicatif' | 'leclerc' | 'lidl' | 'carrefour' | 'intermarche' | 'auchan' | 'superu'
export type Place = 'placard' | 'frigo' | 'congelateur'
export type Unit = 'g' | 'ml' | 'pièce'
export interface PantryItem { id: string; name: string; ingredientId?: string; qty: number; unit: Unit; expiry?: string; place: Place }
export interface Expense { id: string; planId: string; label: string; amount: number; date: string }

export interface AppData {
  version: 1
  onboarded: boolean
  profile: Profile
  favorites: string[]
  customRecipes: import('./lib/recipes').Recipe[]
  plan: import('./lib/planner').Plan | null
  history: import('./lib/planner').Plan[]
  shopping: Shopping
  store: StoreId
  /** Prix saisis par l'utilisateur : enseigne, puis ingrédient, en €/kg, €/l ou €/pièce selon l'unité de l'ingrédient. */
  prices: Record<string, Record<string, number>>
  expenses: Expense[]
  pantry: PantryItem[]
  pantryInList: boolean
}

export interface ManualItem { id: string; name: string; qty: string; aisle: string }
export interface Shopping { checked: string[]; removed: string[]; qty: Record<string, number>; notes: Record<string, string>; manual: ManualItem[]; stocked: string[] }
export const EMPTY_SHOPPING: Shopping = { checked: [], removed: [], qty: {}, notes: {}, manual: [], stocked: [] }

export const DIETS: Diet[] = ['omnivore', 'végétarien', 'végétalien', 'pescétarien', 'sans gluten']
export const DIFFICULTIES: Difficulty[] = ['facile', 'moyen', 'avancé']
export const ALLERGENS = ['gluten', 'lait', 'œufs', 'arachides', 'fruits à coque', 'soja', 'poisson', 'crustacés', 'mollusques', 'céleri', 'moutarde', 'sésame', 'lupin', 'sulfites']
export const EQUIPMENT = ['four', 'plaques de cuisson', 'micro-ondes', 'mixeur', 'robot cuiseur', 'cocotte-minute', 'airfryer', 'mijoteuse', 'poêle', 'wok']

export const DEFAULT_PROFILE: Profile = {
  adults: 2, children: 0, mealsPerDay: 2, days: 7, weeklyBudget: 100, maxPrepMinutes: 45,
  difficulty: 'moyen', diet: 'omnivore', allergies: [], dislikes: [], favorites: [],
  equipment: ['four', 'plaques de cuisson', 'micro-ondes'], portions: 2
}

export const DEFAULT_DATA: AppData = { version: 1, onboarded: false, profile: DEFAULT_PROFILE, favorites: [], customRecipes: [], plan: null, history: [], shopping: EMPTY_SHOPPING, store: 'leclerc', prices: {}, expenses: [], pantry: [], pantryInList: true }
