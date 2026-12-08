import { useMemo, useState } from 'react'
import { Plus, Trash2, Snowflake, Sun, AlertTriangle, Clock, Sparkles, ChefHat } from 'lucide-react'
import { AppData, Place, PantryItem } from '../types'
import { BUILTIN_RECIPES, INGREDIENTS, INGREDIENT_BY_ID } from '../lib/recipes'
import { PLACES, FREEZE_MONTHS, THAW_DAYS, addDays, addMonths, addPantryItem, daysLeft, deductFromPantry, fmtQty, isoDate, matchIngredient, statusOf, suggestRecipes, toBaseUnit } from '../lib/pantry'
import { emojiFor } from '../components/RecipeArt'
import RecipeDetail from '../components/RecipeDetail'

const BADGE = { expired: 'bg-terra-500 text-paper', soon: 'bg-terra-100 text-terra-700', ok: 'bg-sage-100 text-sage-900', none: 'bg-sage-100 text-sage-700' }
const label = (it: PantryItem) => {
  const d = daysLeft(it.expiry); if (d === null) return 'Sans date'
  return d < 0 ? `Périmé depuis ${-d} j` : d === 0 ? 'Périme aujourd’hui' : d === 1 ? 'Demain' : `${d} jours`
}

export default function Pantry({ data, setData }: { data: AppData; setData: (d: AppData) => void }) {
  const [name, setName] = useState(''), [qty, setQty] = useState('1'), [unit, setUnit] = useState('g'), [expiry, setExpiry] = useState(''), [place, setPlace] = useState<Place>('placard')
  const [tab, setTab] = useState<Place | 'tous'>('tous')
  const [error, setError] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const all = useMemo(() => [...BUILTIN_RECIPES, ...data.customRecipes], [data.customRecipes])
  const { pantry } = data
  const matchedId = matchIngredient(name)
  const ing = matchedId ? INGREDIENT_BY_ID.get(matchedId) : undefined
  const units = ing ? (ing.unit === 'g' ? ['g', 'kg'] : ing.unit === 'ml' ? ['ml', 'l'] : ['pièce']) : ['g', 'kg', 'ml', 'l', 'pièce']
  const unitValue = units.includes(unit) ? unit : units[0]

  const set = (next: PantryItem[]) => setData({ ...data, pantry: next })
  const patch = (id: string, p: Partial<PantryItem>) => set(pantry.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const add = () => {
    const q = Number(qty.replace(',', '.'))
    if (!name.trim()) return setError('Indiquez le nom du produit.')
    if (!Number.isFinite(q) || q <= 0) return setError('Indiquez une quantité supérieure à zéro.')
    const b = toBaseUnit(q, unitValue)
    set(addPantryItem(pantry, { name: ing ? ing.name : name.trim(), ingredientId: matchedId, qty: b.qty, unit: b.unit, expiry: expiry || undefined, place }))
    setError(''); setName(''); setQty('1'); setExpiry('')
  }
  const freeze = (it: PantryItem) => patch(it.id, { place: 'congelateur', expiry: isoDate(addMonths(new Date(), FREEZE_MONTHS)) })
  const thaw = (it: PantryItem) => patch(it.id, { place: 'frigo', expiry: isoDate(addDays(new Date(), THAW_DAYS)) })

  const sorted = useMemo(() => [...pantry].filter((p) => tab === 'tous' || p.place === tab).sort((a, b) => (a.expiry ?? '9999').localeCompare(b.expiry ?? '9999') || a.name.localeCompare(b.name, 'fr')), [pantry, tab])
  const expired = pantry.filter((p) => statusOf(p) === 'expired').length, soon = pantry.filter((p) => statusOf(p) === 'soon').length
  const suggestions = useMemo(() => suggestRecipes(pantry, all, data.profile).slice(0, 8), [pantry, all, data.profile])
  const open = openId ? all.find((r) => r.id === openId) : undefined
  const names = useMemo(() => INGREDIENTS.map((i) => i.name).sort((a, b) => a.localeCompare(b, 'fr')), [])

  return (
    <div className="space-y-5">
      <header><h1 className="font-display text-3xl">Mon garde-manger</h1>
        <p className="mt-1 text-sage-700">{pantry.length === 0 ? 'Ajoutez vos produits pour éviter le gaspillage et alléger vos courses.' : `${pantry.length} produit${pantry.length > 1 ? 's' : ''}, ${soon} bientôt à consommer, ${expired} périmé${expired > 1 ? 's' : ''}.`}</p></header>

      <section className="card space-y-3 p-4" aria-label="Ajouter un produit">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_6rem_6rem]">
          <input className="field col-span-2 sm:col-span-1" list="pantry-names" aria-label="Produit" placeholder="Produit (ex. riz, lait, œuf)" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <input className="field" inputMode="decimal" aria-label="Quantité" value={qty} onChange={(e) => setQty(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <select className="field" aria-label="Unité" value={unitValue} onChange={(e) => setUnit(e.target.value)}>{units.map((u) => <option key={u}>{u}</option>)}</select>
        </div>
        <datalist id="pantry-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <label className="block text-sm"><span className="mb-1 block text-sage-700">Date de péremption</span><input className="field" type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} /></label>
          <label className="block text-sm"><span className="mb-1 block text-sage-700">Rangé dans</span>
            <select className="field" value={place} onChange={(e) => setPlace(e.target.value as Place)}>{PLACES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
          <button className="btn-primary col-span-2 self-end py-3 sm:col-span-1" onClick={add}><Plus size={18} />Ajouter</button>
        </div>
        {name.trim() && !ing && <p className="text-xs text-sage-700">Produit hors de la base : il sera listé, mais ne sera pas déduit automatiquement des recettes.</p>}
        {error && <p role="alert" className="text-sm text-terra-700">{error}</p>}
      </section>

      {(expired > 0 || soon > 0) && (
        <p role="status" className="flex items-start gap-2 rounded-2xl bg-terra-100 px-4 py-3 text-sm text-terra-700"><AlertTriangle size={16} className="mt-0.5 shrink-0" />
          {soon > 0 && `${soon} produit${soon > 1 ? 's' : ''} à consommer dans les 3 jours. Le générateur de menus les privilégie. `}{expired > 0 && `${expired} produit${expired > 1 ? 's sont périmés' : ' est périmé'} : ${expired > 1 ? 'ils sont ignorés' : 'il est ignoré'} dans les calculs.`}</p>
      )}

      {pantry.length > 0 && (
        <section>
          <div role="tablist" aria-label="Lieu de stockage" className="mb-3 flex gap-2 overflow-x-auto">
            {([{ id: 'tous', label: 'Tout' }, ...PLACES] as { id: Place | 'tous'; label: string }[]).map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${tab === t.id ? 'bg-sage-700 text-paper' : 'bg-sage-100 text-sage-900'}`}>
                {t.label} ({t.id === 'tous' ? pantry.length : pantry.filter((p) => p.place === t.id).length})</button>
            ))}
          </div>
          {sorted.length === 0 ? <div className="card p-6 text-center text-sage-700">Rien ici pour l’instant.</div> : (
            <ul className="card divide-y divide-sage-100">
              {sorted.map((it) => {
                const st = statusOf(it)
                return (
                  <li key={it.id} className="space-y-2 p-4">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1"><div className="truncate font-medium">{it.name}</div>
                        <div className="text-xs text-sage-700">{PLACES.find((p) => p.id === it.place)?.label}{it.ingredientId ? '' : ' · hors base'}</div></div>
                      <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${BADGE[st]}`}>{st !== 'none' && <Clock size={12} />}{label(it)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input aria-label={`Quantité de ${it.name}`} className="w-24 rounded-xl border border-sage-300 bg-paper px-2 py-1.5 text-right" type="number" min={0} step="any"
                        value={Math.round(it.qty * 10) / 10} onChange={(e) => patch(it.id, { qty: Math.max(0, Number(e.target.value)) })} />
                      <span className="text-sm text-sage-700">{it.unit}{it.qty >= 1000 && it.unit !== 'pièce' ? ` (${fmtQty(it.qty, it.unit)})` : ''}</span>
                      <input aria-label={`Date de péremption de ${it.name}`} type="date" className="rounded-xl border border-sage-300 bg-paper px-2 py-1.5 text-sm" value={it.expiry ?? ''} onChange={(e) => patch(it.id, { expiry: e.target.value || undefined })} />
                      <span className="flex-1" />
                      {it.place !== 'congelateur' && st !== 'expired' && <button className="btn-soft !px-3 !py-1.5" onClick={() => freeze(it)}><Snowflake size={15} />Congeler</button>}
                      {it.place === 'congelateur' && <button className="btn-soft !px-3 !py-1.5" onClick={() => thaw(it)}><Sun size={15} />Décongeler</button>}
                      <button className="rounded-full p-2 hover:bg-terra-100" aria-label={`Supprimer ${it.name}`} onClick={() => set(pantry.filter((x) => x.id !== it.id))}><Trash2 size={16} /></button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="mt-2 text-xs text-sage-500">Congeler repousse la date de {FREEZE_MONTHS} mois, décongeler la ramène à {THAW_DAYS} jours : ajustez-les si besoin. Les produits périmés ne sont pas utilisés dans les calculs.</p>
        </section>
      )}

      <section className="card space-y-1 p-4">
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5 accent-[#5E7052]" checked={data.pantryInList} onChange={(e) => setData({ ...data, pantryInList: e.target.checked })} />Déduire mon garde-manger de la liste de courses</label>
      </section>

      <section aria-label="Recettes avec mes produits">
        <h2 className="mb-1 flex items-center gap-2 font-display text-xl"><Sparkles size={18} className="text-terra-500" />Recettes avec mes produits</h2>
        {suggestions.length === 0 ? <div className="card p-6 text-center text-sage-700">{pantry.length === 0 ? 'Ajoutez des produits pour voir des idées de recettes.' : 'Aucune recette compatible avec votre profil n’utilise vos produits.'}</div> : (
          <ul className="space-y-2">
            {suggestions.map((s) => (
              <li key={s.recipe.id}><button className="card flex w-full items-center gap-3 p-3 text-left hover:bg-sage-100/50" onClick={() => setOpenId(s.recipe.id)}>
                <span className="text-3xl" aria-hidden>{emojiFor(s.recipe)}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{s.recipe.name}</span>
                  <span className="block text-xs text-sage-700">{s.have + s.partial} sur {s.total} ingrédients en stock{s.urgent.length > 0 && <span className="ml-1 font-semibold text-terra-700">· à consommer : {s.urgent.join(', ')}</span>}</span>
                  {s.missing.length > 0 && <span className="block truncate text-xs text-sage-500">Manque : {s.missing.join(', ')}</span>}</span>
                <ChefHat size={18} className="shrink-0 text-sage-500" />
              </button></li>
            ))}
          </ul>
        )}
      </section>

      {open && <RecipeDetail key={open.id} recipe={open} profile={data.profile} favorite={data.favorites.includes(open.id)}
        onFavorite={() => setData({ ...data, favorites: data.favorites.includes(open.id) ? data.favorites.filter((x) => x !== open.id) : [...data.favorites, open.id] })}
        onDeduct={(r, p) => { const res = deductFromPantry(data, r, p); setData(res.data); return res.summary }} onClose={() => setOpenId(null)} />}
    </div>
  )
}
