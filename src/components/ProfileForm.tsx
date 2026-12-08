import { useState } from 'react'
import { X } from 'lucide-react'
import { ALLERGENS, DIETS, DIFFICULTIES, EQUIPMENT, Difficulty, Diet, Profile } from '../types'

interface Props { value: Profile; onChange: (p: Profile) => void }

function Num({ label, value, min, max, step = 1, suffix, onChange }: { label: string; value: number; min: number; max: number; step?: number; suffix?: string; onChange: (n: number) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      <div className="flex items-center gap-2">
        <input className="field" type="number" inputMode="decimal" min={min} max={max} step={step} value={Number.isFinite(value) ? value : ''}
          onChange={(e) => { const n = Number(e.target.value); onChange(Math.min(max, Math.max(min, Number.isFinite(n) ? n : min))) }} />
        {suffix && <span className="text-sm text-sage-700">{suffix}</span>}
      </div>
    </label>
  )
}

function Chips({ label, options, selected, onToggle }: { label: string; options: string[]; selected: string[]; onToggle: (o: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = selected.includes(o)
          return (
            <button type="button" key={o} aria-pressed={on} onClick={() => onToggle(o)}
              className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${on ? 'border-sage-700 bg-sage-700 text-paper' : 'border-sage-300 bg-paper hover:bg-sage-100'}`}>{o}</button>
          )
        })}
      </div>
    </fieldset>
  )
}

function Tags({ label, hint, values, onChange }: { label: string; hint: string; values: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState('')
  const add = () => {
    const t = text.trim().toLowerCase()
    if (t && !values.includes(t)) onChange([...values, t])
    setText('')
  }
  return (
    <div>
      <span className="mb-1 block text-sm font-medium">{label}</span>
      <div className="flex gap-2">
        <input className="field" value={text} placeholder={hint} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
        <button type="button" className="btn-soft shrink-0" onClick={add}>Ajouter</button>
      </div>
      {values.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {values.map((v) => (
            <li key={v} className="flex items-center gap-1 rounded-full bg-sage-100 py-1 pl-3 pr-1.5 text-sm">
              {v}
              <button type="button" aria-label={`Retirer ${v}`} className="rounded-full p-1 hover:bg-sage-300/60" onClick={() => onChange(values.filter((x) => x !== v))}><X size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const toggle = (list: string[], o: string) => (list.includes(o) ? list.filter((x) => x !== o) : [...list, o])

export default function ProfileForm({ value: p, onChange }: Props) {
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => onChange({ ...p, [k]: v })
  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h3 className="font-display text-xl">Votre foyer</h3>
        <div className="grid grid-cols-2 gap-4">
          <Num label="Adultes" value={p.adults} min={0} max={12} onChange={(n) => set('adults', n)} />
          <Num label="Enfants" value={p.children} min={0} max={12} onChange={(n) => set('children', n)} />
          <Num label="Portions par recette" value={p.portions} min={1} max={24} onChange={(n) => set('portions', n)} />
          <Num label="Repas par jour" value={p.mealsPerDay} min={1} max={4} onChange={(n) => set('mealsPerDay', n)} />
          <Num label="Jours à planifier" value={p.days} min={1} max={14} onChange={(n) => set('days', n)} />
          <Num label="Budget par semaine" value={p.weeklyBudget} min={0} max={2000} step={5} suffix="€" onChange={(n) => set('weeklyBudget', n)} />
        </div>
      </section>

      <section className="space-y-4">
        <h3 className="font-display text-xl">En cuisine</h3>
        <div className="grid grid-cols-2 gap-4">
          <Num label="Préparation maximale" value={p.maxPrepMinutes} min={5} max={240} step={5} suffix="min" onChange={(n) => set('maxPrepMinutes', n)} />
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Difficulté</span>
            <select className="field" value={p.difficulty} onChange={(e) => set('difficulty', e.target.value as Difficulty)}>
              {DIFFICULTIES.map((d) => <option key={d}>{d}</option>)}
            </select>
          </label>
          <label className="col-span-2 block">
            <span className="mb-1 block text-sm font-medium">Régime alimentaire</span>
            <select className="field" value={p.diet} onChange={(e) => set('diet', e.target.value as Diet)}>
              {DIETS.map((d) => <option key={d}>{d}</option>)}
            </select>
          </label>
        </div>
        <Chips label="Équipements disponibles" options={EQUIPMENT} selected={p.equipment} onToggle={(o) => set('equipment', toggle(p.equipment, o))} />
      </section>

      <section className="space-y-4">
        <h3 className="font-display text-xl">Goûts et allergies</h3>
        <Chips label="Allergies : ces allergènes seront toujours exclus" options={ALLERGENS} selected={p.allergies} onToggle={(o) => set('allergies', toggle(p.allergies, o))} />
        <Tags label="Autres allergies ou intolérances" hint="ex. kiwi" values={p.allergies.filter((a) => !ALLERGENS.includes(a))}
          onChange={(extra) => set('allergies', [...p.allergies.filter((a) => ALLERGENS.includes(a)), ...extra])} />
        <Tags label="Aliments détestés" hint="ex. coriandre" values={p.dislikes} onChange={(v) => set('dislikes', v)} />
        <Tags label="Aliments préférés" hint="ex. poulet" values={p.favorites} onChange={(v) => set('favorites', v)} />
      </section>
    </div>
  )
}
