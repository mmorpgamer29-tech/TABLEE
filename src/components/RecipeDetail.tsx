import { useEffect, useState } from 'react'
import { X, Heart, Clock, ChefHat, Users, Minus, Plus, Timer, Pencil, Trash2, Flame, AlertTriangle, CookingPot, Refrigerator } from 'lucide-react'
import { Recipe, derive, euro, formatQty, INGREDIENT_BY_ID } from '../lib/recipes'
import type { Profile } from '../types'
import RecipeArt from './RecipeArt'
import CookMode from './CookMode'

interface Props {
  recipe: Recipe; profile: Profile; favorite: boolean
  onFavorite: () => void; onClose: () => void; onEdit?: () => void; onDelete?: () => void
  /** Retire les ingrédients du garde-manger ; renvoie le message à afficher. */
  onDeduct?: (recipe: Recipe, portions: number) => string
}

export default function RecipeDetail({ recipe: r, profile, favorite, onFavorite, onClose, onEdit, onDelete, onDeduct }: Props) {
  const [cooking, setCooking] = useState(false)
  const [deducted, setDeducted] = useState<string | null>(null)
  const [portions, setPortions] = useState(profile.portions || r.servings)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const d = derive(r)
  const k = portions / r.servings
  const mine = d.allergens.filter((a) => profile.allergies.includes(a))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !cooking && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose, cooking])

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-sage-900/40 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={r.name} onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-paper p-5 sm:rounded-3xl sm:p-7">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-sage-700">{r.cuisine}, {r.category.toLowerCase()}</p>
            <h2 className="font-display text-2xl sm:text-3xl">{r.name}</h2>
          </div>
          <div className="flex shrink-0 gap-1">
            <button aria-label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'} aria-pressed={favorite} onClick={onFavorite} className="rounded-full p-2.5 hover:bg-sage-100">
              <Heart size={22} className={favorite ? 'fill-terra-500 text-terra-500' : ''} />
            </button>
            <button aria-label="Fermer" onClick={onClose} className="rounded-full p-2.5 hover:bg-sage-100"><X size={22} /></button>
          </div>
        </div>
        <RecipeArt recipe={r} size="hero" />
        <p className="mt-4 text-sage-700">{r.desc}</p>
        {mine.length > 0 && <p role="alert" className="mt-3 flex items-center gap-2 rounded-2xl bg-terra-100 px-4 py-2 text-sm text-terra-700"><AlertTriangle size={16} />Contient : {mine.join(', ')}</p>}

        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <li className="flex items-center gap-1.5"><Clock size={16} />Préparation {r.prep} min, cuisson {r.cook} min</li>
          <li className="flex items-center gap-1.5"><ChefHat size={16} />{r.difficulty}</li>
          <li className="flex items-center gap-1.5"><Flame size={16} />{d.kcal} kcal par portion</li>
        </ul>
        <div className="mt-4 grid grid-cols-4 gap-2 text-center text-sm">
          {[['Protéines', `${d.protein} g`], ['Glucides', `${d.carbs} g`], ['Lipides', `${d.fat} g`], ['Coût / portion', euro(d.costPerServing)]].map(([a, b]) => (
            <div key={a} className="rounded-2xl bg-sage-100 px-1 py-2"><div className="font-semibold">{b}</div><div className="text-xs text-sage-700">{a}</div></div>
          ))}
        </div>
        {d.allergens.length > 0 && <p className="mt-3 text-sm text-sage-700">Allergènes : {d.allergens.join(', ')}</p>}
        <p className="mt-1 text-xs text-sage-500">Valeurs nutritionnelles et prix estimés à partir de moyennes indicatives.</p>

        <div className="mt-6 flex items-center justify-between">
          <h3 className="font-display text-xl">Ingrédients</h3>
          <div className="flex items-center gap-2" role="group" aria-label="Nombre de portions">
            <button aria-label="Moins de portions" className="rounded-full bg-sage-100 p-2" onClick={() => setPortions(Math.max(1, portions - 1))}><Minus size={16} /></button>
            <span className="flex min-w-[5.5rem] items-center justify-center gap-1.5 text-sm font-semibold"><Users size={16} />{portions} portion{portions > 1 ? 's' : ''}</span>
            <button aria-label="Plus de portions" className="rounded-full bg-sage-100 p-2" onClick={() => setPortions(Math.min(48, portions + 1))}><Plus size={16} /></button>
          </div>
        </div>
        <ul className="mt-3 divide-y divide-sage-100 rounded-2xl border border-sage-100">
          {r.ingredients.map(({ id, qty }) => {
            const i = INGREDIENT_BY_ID.get(id)
            return <li key={id} className="flex justify-between px-4 py-2 text-sm"><span>{i?.name ?? id}</span><span className="font-medium">{formatQty(id, qty * k)}</span></li>
          })}
        </ul>
        <p className="mt-2 text-sm text-sage-700">Coût total estimé pour {portions} portion{portions > 1 ? 's' : ''} : {euro(d.costPerServing * portions)}</p>

        <h3 className="mt-6 font-display text-xl">Préparation</h3>
        <ol className="mt-3 space-y-3">
          {r.steps.map((s, n) => (
            <li key={n} className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sage-700 text-sm font-semibold text-paper">{n + 1}</span>
              <div><p>{s.text}</p>{s.timer && <p className="mt-1 flex items-center gap-1 text-sm text-terra-700"><Timer size={14} />{s.timer} min</p>}</div>
            </li>
          ))}
        </ol>

        <div className="mt-7 flex flex-wrap gap-3">
          <button className="btn-primary" onClick={() => setCooking(true)}><CookingPot size={17} />Mode cuisine</button>
          {onDeduct && <button className="btn-soft" onClick={() => setDeducted(onDeduct(r, portions))}><Refrigerator size={17} />Retirer du garde-manger</button>}
          {onEdit && <button className="btn-soft" onClick={onEdit}><Pencil size={17} />{r.custom ? 'Modifier' : 'Créer ma version'}</button>}
          {onDelete && !confirmDelete && <button className="btn-danger" onClick={() => setConfirmDelete(true)}><Trash2 size={17} />Supprimer</button>}
          {onDelete && confirmDelete && <button className="btn bg-terra-500 text-paper" onClick={onDelete}>Confirmer la suppression</button>}
        </div>
        {deducted && <p role="status" className="mt-3 rounded-2xl bg-sage-100 px-4 py-2 text-sm">{deducted}</p>}
      </div>
      {cooking && <CookMode recipe={r} portions={portions} onClose={() => setCooking(false)} onFinish={onDeduct ? (p) => onDeduct(r, p) : undefined} />}
    </div>
  )
}
