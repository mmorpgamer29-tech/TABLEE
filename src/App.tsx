import { useEffect, useMemo, useState } from 'react'
import { Home, CalendarDays, BookOpen, ShoppingBasket, Refrigerator, Heart, Settings as Cog, Leaf, WifiOff } from 'lucide-react'
import { useAppData } from './storage'
import Onboarding from './components/Onboarding'
import Dashboard from './pages/Dashboard'
import Settings from './pages/Settings'
import Pantry from './pages/Pantry'
import Budget from './pages/Budget'
import { buildPriceBook } from './lib/prices'
import { setPriceBook } from './lib/recipes'
import Recipes from './pages/Recipes'
import Menu from './pages/Menu'
import Shopping from './pages/Shopping'

const NAV = [
  { id: 'accueil', label: 'Tableau de bord', Icon: Home },
  { id: 'menu', label: 'Menu de la semaine', Icon: CalendarDays },
  { id: 'recettes', label: 'Recettes', Icon: BookOpen },
  { id: 'courses', label: 'Liste de courses', Icon: ShoppingBasket },
  { id: 'garde-manger', label: 'Mon garde-manger', Icon: Refrigerator },
  { id: 'favoris', label: 'Favoris', Icon: Heart },
  { id: 'parametres', label: 'Paramètres', Icon: Cog }
] as const
type Id = (typeof NAV)[number]['id'] | 'budget'
const SHORT: Record<(typeof NAV)[number]['id'], string> = { accueil: 'Accueil', menu: 'Menu', recettes: 'Recettes', courses: 'Courses', 'garde-manger': 'Stock', favoris: 'Favoris', parametres: 'Réglages' }

const readHash = (): Id => {
  const h = window.location.hash.replace('#', '')
  return h === 'budget' ? 'budget' : ((NAV.find((n) => n.id === h)?.id ?? 'accueil') as Id)
}

export default function App() {
  const { data, setData, reset, saveError } = useAppData()
  const [page, setPage] = useState<Id>(readHash)
  const [online, setOnline] = useState(navigator.onLine)

  useEffect(() => {
    const onHash = () => setPage(readHash())
    const up = () => setOnline(true), down = () => setOnline(false)
    window.addEventListener('hashchange', onHash)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => { window.removeEventListener('hashchange', onHash); window.removeEventListener('online', up); window.removeEventListener('offline', down) }
  }, [])

  // Les prix de l'enseigne choisie s'appliquent à tous les calculs (recettes, menus, courses).
  useMemo(() => setPriceBook(buildPriceBook(data.store, data.prices)), [data.store, data.prices])
  const active = page === 'budget' ? 'courses' : page

  if (!data.onboarded) {
    return <Onboarding initial={data.profile} onDone={(profile) => setData({ ...data, profile, onboarded: true })} />
  }

  const content = {
    accueil: <Dashboard data={data} />,
    menu: <Menu data={data} setData={setData} />,
    recettes: <Recipes data={data} setData={setData} />,
    courses: <Shopping data={data} setData={setData} />,
    'garde-manger': <Pantry data={data} setData={setData} />,
    budget: <Budget data={data} setData={setData} />,
    favoris: <Recipes data={data} setData={setData} favoritesOnly />,
    parametres: <Settings data={data} setData={setData} reset={reset} />
  }[page]

  return (
    <div className="min-h-screen md:flex">
      <aside className="hidden w-64 shrink-0 border-r border-sage-100 bg-paper p-5 md:block">
        <div className="mb-8 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-sage-500 text-paper"><Leaf size={20} /></span>
          <span className="font-display text-2xl">Tablée</span>
        </div>
        <nav aria-label="Navigation principale" className="space-y-1">
          {NAV.map(({ id, label, Icon }) => (
            <a key={id} href={`#${id}`} aria-current={active === id ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors ${active === id ? 'bg-sage-100 text-sage-900' : 'text-sage-700 hover:bg-sage-100/60'}`}>
              <Icon size={18} className={active === id ? 'text-terra-500' : ''} />{label}
            </a>
          ))}
        </nav>
      </aside>

      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-28 pt-6 md:pb-10 md:pt-10">
        {!online && <p role="status" className="mb-4 flex items-center gap-2 rounded-2xl bg-sage-100 px-4 py-2 text-sm"><WifiOff size={16} />Hors connexion : tout fonctionne, vos données restent sur l’appareil.</p>}
        {saveError && <p role="alert" className="mb-4 rounded-2xl bg-terra-100 px-4 py-2 text-sm text-terra-700">Impossible d’enregistrer sur cet appareil (stockage plein ou bloqué). Exportez vos données depuis les paramètres.</p>}
        {content}
      </main>

      <nav aria-label="Navigation mobile" className="fixed inset-x-0 bottom-0 z-10 flex overflow-x-auto border-t border-sage-100 bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {NAV.map(({ id, label, Icon }) => (
          <a key={id} href={`#${id}`} aria-current={active === id ? 'page' : undefined} aria-label={label}
            className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 px-0.5 py-2.5 text-[10px] ${active === id ? 'text-terra-700' : 'text-sage-700'}`}>
            <Icon size={21} /><span className="max-w-full truncate">{SHORT[id]}</span>
          </a>
        ))}
      </nav>
    </div>
  )
}
