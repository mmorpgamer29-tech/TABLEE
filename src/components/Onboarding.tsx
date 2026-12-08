import { useState } from 'react'
import { Leaf } from 'lucide-react'
import ProfileForm from './ProfileForm'
import { Profile } from '../types'

export default function Onboarding({ initial, onDone }: { initial: Profile; onDone: (p: Profile) => void }) {
  const [p, setP] = useState(initial)
  return (
    <main className="mx-auto max-w-xl px-5 pb-16 pt-10">
      <div className="mb-8 flex items-center gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sage-500 text-paper"><Leaf /></span>
        <div>
          <h1 className="font-display text-3xl">Bienvenue sur Tablée</h1>
          <p className="text-sage-700">Quelques réponses pour des menus qui vous ressemblent.</p>
        </div>
      </div>
      <div className="card p-5 sm:p-7"><ProfileForm value={p} onChange={setP} /></div>
      <p className="mt-4 text-sm text-sage-700">Tout reste sur votre appareil. Vous pourrez tout modifier dans les paramètres.</p>
      <button className="btn-primary mt-6 w-full py-3 text-base" onClick={() => onDone(p)}>Enregistrer et commencer</button>
    </main>
  )
}
