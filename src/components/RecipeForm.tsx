import { useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { CATEGORIES, CUISINES, INGREDIENTS, INGREDIENT_BY_ID, Recipe } from '../lib/recipes'
import { DIFFICULTIES, Difficulty } from '../types'

interface Props { initial?: Recipe; onSave: (r: Recipe) => void; onCancel: () => void }

export default function RecipeForm({ initial, onSave, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [desc, setDesc] = useState(initial?.desc ?? '')
  const [cuisine, setCuisine] = useState(initial?.cuisine ?? CUISINES[0])
  const [category, setCategory] = useState(initial?.category ?? CATEGORIES[0])
  const [prep, setPrep] = useState(initial?.prep ?? 15)
  const [cook, setCook] = useState(initial?.cook ?? 20)
  const [difficulty, setDifficulty] = useState<Difficulty>(initial?.difficulty ?? 'facile')
  const [servings, setServings] = useState(initial?.servings ?? 4)
  const [ings, setIngs] = useState(initial?.ingredients ?? [{ id: INGREDIENTS[0].id, qty: 100 }])
  const [steps, setSteps] = useState((initial?.steps ?? []).map((s) => s.text + (s.timer ? ` @${s.timer}` : '')).join('\n'))
  const [error, setError] = useState('')
  const num = (v: string, min: number) => Math.max(min, Number(v) || min)

  const save = () => {
    const stepList = steps.split('\n').map((s) => s.trim()).filter(Boolean).map((s) => {
      const m = s.match(/\s*@(\d+)$/)
      return m ? { text: s.slice(0, m.index), timer: Number(m[1]) } : { text: s }
    })
    if (!name.trim()) return setError('Donnez un nom à la recette.')
    if (ings.length === 0 || ings.some((i) => !(i.qty > 0))) return setError('Chaque ingrédient doit avoir une quantité supérieure à 0.')
    if (stepList.length === 0) return setError('Ajoutez au moins une étape de préparation.')
    onSave({
      id: initial?.custom ? initial.id : `perso-${Date.now()}`, name: name.trim(), desc: desc.trim(), cuisine, category, prep, cook, difficulty, servings,
      equipment: initial?.equipment ?? ['plaques de cuisson'], ingredients: ings, steps: stepList, custom: true
    })
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-sage-900/40 sm:items-center">
      <div role="dialog" aria-modal="true" aria-label="Recette personnelle" className="max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-paper p-5 sm:rounded-3xl sm:p-7">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl">{initial?.custom ? 'Modifier ma recette' : initial ? 'Ma version de la recette' : 'Nouvelle recette'}</h2>
          <button aria-label="Fermer" onClick={onCancel} className="rounded-full p-2.5 hover:bg-sage-100"><X size={22} /></button>
        </div>
        <div className="space-y-4">
          <label className="block"><span className="mb-1 block text-sm font-medium">Nom du plat</span><input className="field" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="block"><span className="mb-1 block text-sm font-medium">Description</span><input className="field" value={desc} onChange={(e) => setDesc(e.target.value)} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label><span className="mb-1 block text-sm font-medium">Cuisine</span><select className="field" value={cuisine} onChange={(e) => setCuisine(e.target.value)}>{CUISINES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label><span className="mb-1 block text-sm font-medium">Catégorie</span><select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label><span className="mb-1 block text-sm font-medium">Préparation (min)</span><input className="field" type="number" min={0} value={prep} onChange={(e) => setPrep(num(e.target.value, 0))} /></label>
            <label><span className="mb-1 block text-sm font-medium">Cuisson (min)</span><input className="field" type="number" min={0} value={cook} onChange={(e) => setCook(num(e.target.value, 0))} /></label>
            <label><span className="mb-1 block text-sm font-medium">Difficulté</span><select className="field" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>{DIFFICULTIES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label><span className="mb-1 block text-sm font-medium">Portions</span><input className="field" type="number" min={1} value={servings} onChange={(e) => setServings(num(e.target.value, 1))} /></label>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Ingrédients (quantités pour {servings} portion{servings > 1 ? 's' : ''})</legend>
            <ul className="space-y-2">
              {ings.map((row, n) => (
                <li key={n} className="flex items-center gap-2">
                  <select aria-label="Ingrédient" className="field" value={row.id} onChange={(e) => setIngs(ings.map((x, j) => (j === n ? { ...x, id: e.target.value } : x)))}>
                    {INGREDIENTS.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                  </select>
                  <input aria-label="Quantité" className="field !w-24" type="number" min={0} step="any" value={row.qty} onChange={(e) => setIngs(ings.map((x, j) => (j === n ? { ...x, qty: Number(e.target.value) } : x)))} />
                  <span className="w-10 text-sm text-sage-700">{INGREDIENT_BY_ID.get(row.id)?.unit}</span>
                  <button aria-label="Retirer l'ingrédient" className="rounded-full p-2 hover:bg-sage-100" onClick={() => setIngs(ings.filter((_, j) => j !== n))}><Trash2 size={16} /></button>
                </li>
              ))}
            </ul>
            <button type="button" className="btn-soft mt-2" onClick={() => setIngs([...ings, { id: INGREDIENTS[0].id, qty: 100 }])}><Plus size={16} />Ajouter un ingrédient</button>
          </fieldset>
          <label className="block"><span className="mb-1 block text-sm font-medium">Étapes (une par ligne ; ajoutez « @10 » en fin de ligne pour un minuteur de 10 min)</span>
            <textarea className="field min-h-[9rem]" value={steps} onChange={(e) => setSteps(e.target.value)} /></label>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-terra-700">{error}</p>}
        <div className="mt-6 flex gap-3"><button className="btn-primary" onClick={save}>Enregistrer</button><button className="btn-soft" onClick={onCancel}>Annuler</button></div>
      </div>
    </div>
  )
}
