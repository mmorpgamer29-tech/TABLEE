import { Recipe, INGREDIENT_BY_ID } from '../lib/recipes'

const BG: Record<string, string> = { Française: '#E6EBDF', Italienne: '#F5DDD2', Asiatique: '#F0E4C8', Méditerranéenne: '#DCE6D3', Internationale: '#EBD9CC' }

/** Mots du nom du plat -> pictogramme (le premier qui correspond l'emporte). */
const NAME_RULES: [RegExp, string][] = [
  [/pizza/, '🍕'], [/burger/, '🍔'], [/croque/, '🥪'], [/wrap|fajita|tacos|quesadilla/, '🌮'],
  [/ramen|nouilles|pad tha/, '🍜'], [/curry|dal |tikka|butter chicken|masala/, '🍛'],
  [/paella|tajine|cassoulet|goulash|chili|shakshuka|saganaki|cacciatora/, '🥘'],
  [/risotto|riz |riz$|polenta|bibimbap|couscous|taboul/, '🍚'],
  [/lasagne|spaghetti|penne|tagliatelle|gnocchi|pâtes|carbonara/, '🍝'],
  [/crêpe|pancake/, '🥞'], [/cookie/, '🍪'], [/mousse|chocolat/, '🍫'], [/yaourt/, '🥛'], [/orange/, '🍊'],
  [/tiramisu|gâteau|banana bread|clafoutis|crumble/, '🍰'], [/tarte|quiche|pie\b/, '🥧'],
  [/omelette|frittata|tortilla|œufs|oeufs/, '🍳'], [/falafel|houmous/, '🧆'], [/kefta/, '🥙'],
  [/gratin|tartiflette|parmigiana|moussaka/, '🧀'], [/aubergine|ratatouille/, '🍆'],
  [/moules|crevettes/, '🦐'], [/saumon|cabillaud|colin|truite|fish|poisson|thon/, '🐟'],
  [/saucisse|choucroute|potée/, '🌭'], [/salade|panzanella/, '🥗'], [/soupe|velouté|gaspacho|minestrone|chowder/, '🍲']
]

export function emojiFor(r: Recipe): string {
  const name = r.name.toLowerCase()
  for (const [re, e] of NAME_RULES) if (re.test(name)) return e
  const ids = r.ingredients.map((x) => x.id)
  if (r.category === 'Soupe') return '🍲'
  if (r.category === 'Salade') return '🥗'
  if (r.category === 'Dessert') return '🍰'
  if (ids.some((i) => ['boeuf', 'boeufbraiser', 'porc', 'agneau'].includes(i))) return '🥩'
  if (ids.some((i) => INGREDIENT_BY_ID.get(i)?.kind === 'meat')) return '🍗'
  if (ids.some((i) => INGREDIENT_BY_ID.get(i)?.kind === 'fish')) return '🐟'
  return '🥦'
}

/** Illustration locale : assiette stylisée sur fond lié à la cuisine, sans image externe. */
export default function RecipeArt({ recipe, size = 'card' }: { recipe: Recipe; size?: 'card' | 'hero' }) {
  return (
    <div className={`relative grid place-items-center overflow-hidden ${size === 'hero' ? 'h-40 rounded-3xl' : 'h-32'}`} style={{ background: BG[recipe.cuisine] ?? '#E6EBDF' }} aria-hidden>
      <svg viewBox="0 0 120 120" className="absolute h-[120%] w-auto opacity-60"><circle cx="60" cy="60" r="52" fill="#FCFAF5" /><circle cx="60" cy="60" r="38" fill="none" stroke="#C4694A" strokeOpacity=".35" strokeWidth="3" /></svg>
      <span className="relative text-5xl">{emojiFor(recipe)}</span>
    </div>
  )
}
