import { useMemo, useState } from 'react'
import { Search, Heart, Clock, Plus, SlidersHorizontal, ShieldCheck } from 'lucide-react'
import { BUILTIN_RECIPES, CATEGORIES, CUISINES, Recipe, derive, euro, fitsProfile, norm, INGREDIENT_BY_ID } from '../lib/recipes'
import { AppData, DIFFICULTIES } from '../types'
import RecipeArt from '../components/RecipeArt'
import RecipeDetail from '../components/RecipeDetail'
import RecipeForm from '../components/RecipeForm'
import { deductFromPantry } from '../lib/pantry'

interface Props { data: AppData; setData: (d: AppData) => void; favoritesOnly?: boolean }

export default function Recipes({ data, setData, favoritesOnly = false }: Props) {
  const [q, setQ] = useState('')
  const [cuisine, setCuisine] = useState('')
  const [category, setCategory] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [maxTime, setMaxTime] = useState(0)
  const [tag, setTag] = useState('')
  const [useProfile, setUseProfile] = useState(true)
  const [showFilters, setShowFilters] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [form, setForm] = useState<{ recipe?: Recipe } | null>(null)

  const all = useMemo(() => [...BUILTIN_RECIPES, ...data.customRecipes], [data.customRecipes])
  const base = favoritesOnly ? all.filter((r) => data.favorites.includes(r.id)) : all
  const list = useMemo(() => {
    const nq = norm(q)
    return base.filter((r) => {
      const d = derive(r)
      if (useProfile && !fitsProfile(r, data.profile)) return false
      if (cuisine && r.cuisine !== cuisine) return false
      if (category && r.category !== category) return false
      if (difficulty && r.difficulty !== difficulty) return false
      if (maxTime && d.total > maxTime) return false
      if (tag && !d.tags.includes(tag)) return false
      if (nq && !(norm(r.name).includes(nq) || norm(r.desc).includes(nq) || r.ingredients.some((x) => norm(INGREDIENT_BY_ID.get(x.id)?.name ?? '').includes(nq)))) return false
      return true
    }).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  }, [base, q, cuisine, category, difficulty, maxTime, tag, useProfile, data.profile])
  const hidden = base.length - list.length

  const open = all.find((r) => r.id === openId)
  const toggleFav = (id: string) => setData({ ...data, favorites: data.favorites.includes(id) ? data.favorites.filter((x) => x !== id) : [...data.favorites, id] })
  const save = (r: Recipe) => {
    const exists = data.customRecipes.some((x) => x.id === r.id)
    setData({ ...data, customRecipes: exists ? data.customRecipes.map((x) => (x.id === r.id ? r : x)) : [...data.customRecipes, r] })
    setForm(null); setOpenId(r.id)
  }
  const remove = (id: string) => { setData({ ...data, customRecipes: data.customRecipes.filter((r) => r.id !== id), favorites: data.favorites.filter((f) => f !== id) }); setOpenId(null) }
  const sel = 'field !w-auto !py-2 text-sm'

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">{favoritesOnly ? 'Favoris' : 'Recettes'}</h1>
          <p className="mt-1 text-sage-700">{list.length} recette{list.length > 1 ? 's' : ''}{hidden > 0 && useProfile ? `, ${hidden} masquée${hidden > 1 ? 's' : ''} par votre profil` : ''}</p>
        </div>
        {!favoritesOnly && <button className="btn-primary shrink-0" onClick={() => setForm({})}><Plus size={18} />Nouvelle</button>}
      </header>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sage-500" />
          <input className="field !pl-11" type="search" placeholder="Plat ou ingrédient" aria-label="Rechercher une recette" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="btn-soft" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal size={18} />Filtres</button>
      </div>

      {showFilters && (
        <div className="card flex flex-wrap items-center gap-2 p-4">
          <select aria-label="Cuisine" className={sel} value={cuisine} onChange={(e) => setCuisine(e.target.value)}><option value="">Toutes les cuisines</option>{CUISINES.map((c) => <option key={c}>{c}</option>)}</select>
          <select aria-label="Catégorie" className={sel} value={category} onChange={(e) => setCategory(e.target.value)}><option value="">Toutes les catégories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          <select aria-label="Difficulté" className={sel} value={difficulty} onChange={(e) => setDifficulty(e.target.value)}><option value="">Toutes difficultés</option>{DIFFICULTIES.map((c) => <option key={c}>{c}</option>)}</select>
          <select aria-label="Temps total maximum" className={sel} value={maxTime} onChange={(e) => setMaxTime(Number(e.target.value))}><option value={0}>Durée libre</option>{[20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} min max</option>)}</select>
          <select aria-label="Étiquette" className={sel} value={tag} onChange={(e) => setTag(e.target.value)}><option value="">Toutes étiquettes</option><option>rapide</option><option>économique</option><option>végétarien</option></select>
          <label className="flex items-center gap-2 px-2 text-sm"><input type="checkbox" checked={useProfile} onChange={(e) => setUseProfile(e.target.checked)} className="h-4 w-4 accent-sage-700" />Respecter mon profil (allergies, régime, goûts)</label>
        </div>
      )}

      {list.length === 0 ? (
        <div className="card p-10 text-center text-sage-700">
          {favoritesOnly && data.favorites.length === 0 ? 'Touchez le cœur d’une recette pour la retrouver ici.' : 'Aucune recette ne correspond. Essayez de retirer un filtre.'}
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {list.map((r) => {
            const d = derive(r), fav = data.favorites.includes(r.id)
            return (
              <li key={r.id} className="card relative overflow-hidden">
                <button className="block w-full text-left" onClick={() => setOpenId(r.id)} aria-label={`Ouvrir ${r.name}`}>
                  <RecipeArt recipe={r} />
                  <div className="p-3">
                    <h2 className="font-display text-base leading-snug">{r.name}</h2>
                    <p className="mt-1 flex items-center gap-1 text-xs text-sage-700"><Clock size={13} />{d.total} min, {euro(d.costPerServing)} / portion</p>
                    {r.custom && <p className="mt-1 text-xs text-terra-700">Ma recette</p>}
                  </div>
                </button>
                <button aria-label={fav ? 'Retirer des favoris' : 'Ajouter aux favoris'} aria-pressed={fav} onClick={() => toggleFav(r.id)} className="absolute right-2 top-2 rounded-full bg-paper/90 p-2">
                  <Heart size={18} className={fav ? 'fill-terra-500 text-terra-500' : ''} />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {useProfile && data.profile.allergies.length > 0 && <p className="flex items-center gap-2 text-sm text-sage-700"><ShieldCheck size={16} />Les recettes contenant {data.profile.allergies.join(', ')} sont exclues.</p>}

      {open && !form && (
        <RecipeDetail key={open.id} recipe={open} profile={data.profile} favorite={data.favorites.includes(open.id)} onFavorite={() => toggleFav(open.id)}
          onClose={() => setOpenId(null)} onEdit={() => setForm({ recipe: open })} onDelete={open.custom ? () => remove(open.id) : undefined}
          onDeduct={(r, p) => { const res = deductFromPantry(data, r, p); setData(res.data); return res.summary }} />
      )}
      {form && <RecipeForm initial={form.recipe} onSave={save} onCancel={() => setForm(null)} />}
    </div>
  )
}
