import { useRef, useState } from 'react'
import { Download, Upload, Trash2, CheckCircle2, AlertTriangle } from 'lucide-react'
import ProfileForm from '../components/ProfileForm'
import { AppData } from '../types'
import { sanitize } from '../storage'

interface Props { data: AppData; setData: (d: AppData) => void; reset: () => void }

export default function Settings({ data, setData, reset }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirming, setConfirming] = useState(false)

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tablee-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setMsg({ ok: true, text: 'Sauvegarde téléchargée.' })
  }

  const importData = async (file: File) => {
    try {
      const parsed = sanitize(JSON.parse(await file.text()))
      if (!parsed) throw new Error()
      setData(parsed)
      setMsg({ ok: true, text: 'Données restaurées.' })
    } catch {
      setMsg({ ok: false, text: 'Ce fichier n’est pas une sauvegarde Tablée valide. Rien n’a été modifié.' })
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl">Paramètres</h1>
        <p className="mt-1 text-sage-700">Les modifications sont enregistrées automatiquement sur cet appareil.</p>
      </header>
      <div className="card p-5 sm:p-7"><ProfileForm value={data.profile} onChange={(profile) => setData({ ...data, profile })} /></div>

      <section className="card space-y-4 p-5 sm:p-7">
        <h2 className="font-display text-xl">Vos données</h2>
        <div className="flex flex-wrap gap-3">
          <button className="btn-soft" onClick={exportData}><Download size={18} />Exporter</button>
          <button className="btn-soft" onClick={() => fileRef.current?.click()}><Upload size={18} />Importer</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) importData(f); e.target.value = '' }} />
        </div>
        {msg && (
          <p role="status" className={`flex items-center gap-2 text-sm ${msg.ok ? 'text-sage-700' : 'text-terra-700'}`}>
            {msg.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}{msg.text}
          </p>
        )}
        <hr className="border-sage-100" />
        {!confirming ? (
          <button className="btn-danger" onClick={() => setConfirming(true)}><Trash2 size={18} />Réinitialiser l’application</button>
        ) : (
          <div className="rounded-2xl bg-terra-100 p-4">
            <p className="mb-3 text-sm text-terra-700">Toutes vos données locales seront effacées. Pensez à exporter une sauvegarde avant.</p>
            <div className="flex gap-3">
              <button className="btn bg-terra-500 text-paper hover:bg-terra-700" onClick={() => { reset(); setConfirming(false) }}>Tout effacer</button>
              <button className="btn-soft" onClick={() => setConfirming(false)}>Annuler</button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
