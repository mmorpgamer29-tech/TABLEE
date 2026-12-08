import { Users, Wallet, Clock, UtensilsCrossed, ShieldAlert, Refrigerator } from 'lucide-react'
import { AppData } from '../types'
import { BUILTIN_RECIPES, euro } from '../lib/recipes'
import { planCost } from '../lib/planner'
import { statusOf } from '../lib/pantry'
import { storeName } from '../lib/prices'

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="card flex items-center gap-4 p-4">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sage-100 text-sage-700">{icon}</span>
      <div><div className="text-sm text-sage-700">{label}</div><div className="font-display text-xl">{value}</div></div>
    </div>
  )
}

export default function Dashboard({ data }: { data: AppData }) {
  const p = data.profile
  const people = p.adults + p.children
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl sm:text-4xl">Votre cuisine, bien organisée</h1>
        <p className="mt-1 text-sage-700">Voici le profil utilisé pour composer vos menus.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        <Stat icon={<Users size={20} />} label="Foyer" value={`${p.adults} adulte${p.adults > 1 ? 's' : ''}, ${p.children} enfant${p.children > 1 ? 's' : ''} (${people})`} />
        <Stat icon={<Wallet size={20} />} label="Budget hebdomadaire" value={`${p.weeklyBudget} €`} />
        <Stat icon={<UtensilsCrossed size={20} />} label="Planning" value={`${p.days} jour${p.days > 1 ? 's' : ''}, ${p.mealsPerDay} repas par jour`} />
        <Stat icon={<Clock size={20} />} label="Préparation maximale" value={`${p.maxPrepMinutes} min, ${p.difficulty}`} />
      </div>
      <section className="card p-5">
        <h2 className="mb-2 flex items-center gap-2 font-display text-xl"><ShieldAlert size={20} className="text-terra-500" />Exclusions strictes</h2>
        {p.allergies.length === 0 ? <p className="text-sage-700">Aucune allergie renseignée.</p> : (
          <ul className="flex flex-wrap gap-2">{p.allergies.map((a) => <li key={a} className="rounded-full bg-terra-100 px-3 py-1 text-sm text-terra-700">{a}</li>)}</ul>
        )}
      </section>
      <section className="card p-5">
        <h2 className="mb-1 flex items-center gap-2 font-display text-xl"><Refrigerator size={20} className="text-sage-700" />Garde-manger</h2>
        <p className="text-sage-700">{data.pantry.length === 0 ? 'Aucun produit enregistré.' : `${data.pantry.length} produit${data.pantry.length > 1 ? 's' : ''}, dont ${data.pantry.filter((x) => statusOf(x) === 'soon').length} à consommer vite et ${data.pantry.filter((x) => statusOf(x) === 'expired').length} périmé${data.pantry.filter((x) => statusOf(x) === 'expired').length > 1 ? 's' : ''}.`} <a className="font-semibold text-terra-700 underline" href="#garde-manger">Ouvrir</a></p>
      </section>
      <section className="card p-5">
        <h2 className="font-display text-xl">Menu en cours</h2>
        {data.plan && data.plan.slots.length > 0 ? (
          <p className="mt-1 text-sage-700">{data.plan.days} jours, {euro(planCost(data.plan, [...BUILTIN_RECIPES, ...data.customRecipes]))} sur {euro(p.weeklyBudget)} de budget ({storeName(data.store)}), dépenses réelles {euro(data.expenses.filter((e) => e.planId === data.plan!.id).reduce((t, e) => t + e.amount, 0))}. <a className="font-semibold text-terra-700 underline" href="#budget">Budget</a> · <a className="font-semibold text-terra-700 underline" href="#menu">Voir le menu</a></p>
        ) : <p className="mt-1 text-sage-700">Aucun menu pour l’instant. <a className="font-semibold text-terra-700 underline" href="#menu">Générer ma semaine</a></p>}
      </section>
    </div>
  )
}
