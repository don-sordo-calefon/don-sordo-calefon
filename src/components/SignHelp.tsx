import { useEffect, useState } from 'react'
import { Check, Hand, Info, Play, ShoppingBag, Video, X } from 'lucide-react'

const topics = [
  { icon: Video, label: 'Cómo pedir una reparación' },
  { icon: Check, label: 'Cómo aceptar un presupuesto' },
  { icon: ShoppingBag, label: 'Cómo comprar un repuesto' },
]

export function SignHelp() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <div className="lsc">
        <button
          className="lsc__btn"
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir ayuda en Lengua de Señas"
        >
          <Hand size={26} />
        </button>
        <span className="lsc__label">
          <Hand size={15} /> Ayuda en Lengua de Señas
        </span>
      </div>

      {open && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="lsc-title" onClick={() => setOpen(false)}>
          <div className="modal__panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal__head">
              <div>
                <h3 id="lsc-title">Ayuda en Lengua de Señas</h3>
                <p>Videos explicativos en LSCh, sin texto que leer.</p>
              </div>
              <button className="modal__close" type="button" onClick={() => setOpen(false)} aria-label="Cerrar ayuda">
                <X size={18} />
              </button>
            </div>

            <div className="modal__video">
              <span className="modal__badge">
                <Hand size={13} /> Video en LSCh
              </span>
              <div className="hands" aria-hidden="true">
                <Hand />
                <Hand />
              </div>
              <button className="modal__play" type="button" aria-label="Reproducir video en Lengua de Señas">
                <Play size={26} fill="currentColor" />
              </button>
            </div>

            <div className="modal__topics">
              {topics.map(({ icon: Icon, label }) => (
                <button className="modal__topic" type="button" key={label}>
                  <Icon size={19} />
                  <b>{label}</b>
                </button>
              ))}
            </div>

            <div className="modal__foot">
              <Info size={16} />
              <span>
                Video simulado para el prototipo. En la app, este botón flota sobre todas las
                pantallas y abre un video grabado por Don Sordo en Lengua de Señas Chilena.
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
