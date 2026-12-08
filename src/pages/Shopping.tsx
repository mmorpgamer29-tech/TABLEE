import { useMemo, useState } from 'react'
import { Printer, RotateCcw, Plus, Trash2, StickyNote, Check, Refrigerator, Wallet } from 'lucide-react'
import { BUILTIN_RECIPES, INGREDIENT_BY_ID, euro } from '../lib/recipes'
import { AISLES, shoppingLines } from '../lib/planner'
import { AppData, EMPTY_SHOPPING, Place } from '../types'
import { addPantryItem, stockByIngredient } from '../lib/pantry'
import { storeName } from '../lib/prices'

interface Row { key: string; name: string; aisle: string; qty?: number; unit?: string; manualQty?: string; price: number; stock?: number }

export default function Shopping({ data, setData }: { data: AppData; setData: (d: AppData) => void }) {
  const [name, setName] = useState(''), [qtyText, setQtyText] = useState(''), [aisle, setAisle] = useState('Divers')
  const [notesOpen, setNotesOpen] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const sh = data.shopping
  const all = useMemo(() => [...BUILTIN_RECIPES, ...data.customRecipes], [data.customRecipes])
  const stock = useMemo(() => stockByIngredient(data.pantry), [data.pantry])
  const { rows, covered } = useMemo(() => {
    let covered = 0
    const auto: Row[] = data.plan ? shoppingLines(data.plan, all).flatMap((l) => {
      const have = data.pantryInList ? Math.min(l.qty, stock.get(l.key.slice(4)) ?? 0) : 0
      const edited = sh.qty[l.key]
      const qty = edited ?? Math.max(0, l.qty - have)
      if (edited === undefined && qty <= 0.0001) { covered++; return [] }
      return [{ key: l.key, name: l.name, aisle: l.aisle, qty, unit: l.unit, price: l.price, stock: have > 0 && edited === undefined ? have : undefined }]
    }) : []
    const manual: Row[] = sh.manual.map((m) => ({ key: m.id, name: m.name, aisle: m.aisle, manualQty: m.qty, price: 0 }))
    return { rows: [...auto, ...manual].filter((r) => !sh.removed.includes(r.key)), covered }
  }, [data.plan, all, sh, stock, data.pantryInList])

  const upd = (patch: Partial<typeof sh>) => setData({ ...data, shopping: { ...sh, ...patch } })
  const toggle = (k: string) => upd({ checked: sh.checked.includes(k) ? sh.checked.filter((x) => x !== k) : [...sh.checked, k] })
  const add = () => {
    if (!name.trim()) return
    upd({ manual: [...sh.manual, { id: `m-${Date.now()}`, name: name.trim(), qty: qtyText.trim(), aisle }] }); setName(''); setQtyText('')
  }
  const total = rows.reduce((t, r) => t + (r.qty !== undefined ? r.qty * r.price : 0), 0)
  const toStock = rows.filter((r) => r.key.startsWith('ing:') && r.qty !== undefined && r.qty > 0 && sh.checked.includes(r.key) && !sh.stocked.includes(r.key))
  const stockPurchases = () => {
    let pantry = data.pantry
    for (const r of toStock) {
      const id = r.key.slice(4); const ing = INGREDIENT_BY_ID.get(id); if (!ing) continue
      const place: Place = r.aisle === 'Surgelés' ? 'congelateur' : ['Fruits et légumes', 'Viandes et poissons', 'Produits laitiers'].includes(r.aisle) ? 'frigo' : 'placard'
      pantry = addPantryItem(pantry, { name: ing.name, ingredientId: id, qty: r.qty!, unit: ing.unit, place })
    }
    setData({ ...data, pantry, shopping: { ...sh, stocked: [...sh.stocked, ...toStock.map((r) => r.key)] } })
  }
  const done = rows.filter((r) => sh.checked.includes(r.key)).length

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-3">
        <div><h1 className="font-display text-3xl">Liste de courses</h1>
          <p className="mt-1 text-sage-700">{rows.length === 0 ? 'Générez un menu ou ajoutez des articles.' : `${done} sur ${rows.length} articles cochés, environ ${euro(total)} (${storeName(data.store)}, prix indicatifs)`}</p>
          {covered > 0 && <p className="mt-1 text-sm text-sage-700">{covered} article{covered > 1 ? 's' : ''} déjà couvert{covered > 1 ? 's' : ''} par votre garde-manger.</p>}</div>
        <div className="no-print flex shrink-0 gap-2">
          <a className="btn-soft" href="#budget" aria-label="Budget et prix"><Wallet size={18} /><span className="hidden sm:inline">Budget</span></a>
          <button className="btn-soft" onClick={() => window.print()} aria-label="Imprimer ou enregistrer en PDF"><Printer size={18} /><span className="hidden sm:inline">Imprimer / PDF</span></button>
        </div>
      </header>

      {toStock.length > 0 && <button className="btn-soft no-print" onClick={stockPurchases}><Refrigerator size={17} />Ajouter les {toStock.length} article{toStock.length > 1 ? 's' : ''} cochés à mon garde-manger</button>}

      <div className="card no-print p-4">
        <div className="grid grid-cols-[1fr_6rem] gap-2 sm:grid-cols-[1fr_7rem_11rem_auto]">
          <input className="field" aria-label="Nom de l’article" placeholder="Ajouter un article" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <input className="field" aria-label="Quantité" placeholder="Quantité" value={qtyText} onChange={(e) => setQtyText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <select className="field" aria-label="Rayon" value={aisle} onChange={(e) => setAisle(e.target.value)}>{AISLES.map((a) => <option key={a}>{a}</option>)}</select>
          <button className="btn-primary" onClick={add}><Plus size={18} />Ajouter</button>
        </div>
      </div>

      {rows.length === 0 ? <div className="card p-10 text-center text-sage-700">Votre liste est vide.</div> : AISLES.map((a) => {
        const list = rows.filter((r) => r.aisle === a); if (!list.length) return null
        return (
          <section key={a} className="card p-4">
            <h2 className="mb-1 font-display text-lg">{a}</h2>
            <ul className="divide-y divide-sage-100">
              {list.map((r) => {
                const on = sh.checked.includes(r.key)
                return (
                  <li key={r.key} className="py-2">
                    <div className="flex items-center gap-3">
                      <button role="checkbox" aria-checked={on} aria-label={`Acheté : ${r.name}`} onClick={() => toggle(r.key)} className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg border ${on ? 'border-sage-700 bg-sage-700 text-paper' : 'border-sage-300'}`}>{on && <Check size={15} />}</button>
                      <span className={`min-w-0 flex-1 ${on ? 'text-sage-500 line-through' : ''}`}>{r.name}{r.stock !== undefined && <span className="block text-xs text-sage-700 no-underline">{Math.round(r.stock)} {r.unit === 'pièce' ? 'pc' : r.unit} déjà en stock</span>}{sh.notes[r.key] && <span className="block text-xs text-sage-700 no-underline">{sh.notes[r.key]}</span>}</span>
                      {r.qty !== undefined ? (
                        <span className="flex items-center gap-1 text-sm">
                          <input aria-label={`Quantité de ${r.name}`} className="w-20 rounded-xl border border-sage-300 bg-paper px-2 py-1 text-right" type="number" min={0} step="any"
                            value={Math.round(r.qty * 10) / 10} onChange={(e) => upd({ qty: { ...sh.qty, [r.key]: Math.max(0, Number(e.target.value)) } })} />
                          <span className="w-9 text-sage-700">{r.unit === 'pièce' ? 'pc' : r.unit}</span>
                        </span>
                      ) : <span className="text-sm text-sage-700">{r.manualQty}</span>}
                      <button className="no-print rounded-full p-2 hover:bg-sage-100" aria-label={`Note pour ${r.name}`} onClick={() => setNotesOpen(notesOpen === r.key ? null : r.key)}><StickyNote size={16} /></button>
                      <button className="no-print rounded-full p-2 hover:bg-terra-100" aria-label={`Supprimer ${r.name}`} onClick={() => upd(r.manualQty !== undefined ? { manual: sh.manual.filter((m) => m.id !== r.key) } : { removed: [...sh.removed, r.key] })}><Trash2 size={16} /></button>
                    </div>
                    {notesOpen === r.key && <input autoFocus className="field no-print mt-2 !py-1.5 text-sm" aria-label="Note" placeholder="Ex. marque, rayon, remarque" value={sh.notes[r.key] ?? ''} onChange={(e) => upd({ notes: { ...sh.notes, [r.key]: e.target.value } })} />}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
      {rows.some((r) => r.qty !== undefined) && <p className="text-xs text-sage-500">Les quantités sont indiquées en grammes, millilitres ou pièces. Modifiez-les directement si besoin.</p>}

      <div className="no-print">
        {!confirm ? <button className="btn-danger" onClick={() => setConfirm(true)}><RotateCcw size={17} />Réinitialiser la liste</button> : (
          <div className="rounded-2xl bg-terra-100 p-4"><p className="mb-3 text-sm text-terra-700">Cochages, quantités modifiées, notes, articles supprimés et articles ajoutés seront remis à zéro.</p>
            <div className="flex gap-3"><button className="btn bg-terra-500 text-paper" onClick={() => { setData({ ...data, shopping: EMPTY_SHOPPING }); setConfirm(false) }}>Réinitialiser</button><button className="btn-soft" onClick={() => setConfirm(false)}>Annuler</button></div></div>
        )}
      </div>
    </div>
  )
}
