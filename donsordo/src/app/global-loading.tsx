import { useEffect, useState, useSyncExternalStore } from 'react'

type LoadingEntry = { id: number; message: string; percentage: number | null }
type LoadingSnapshot = LoadingEntry | null

const active = new Map<number, LoadingEntry>()
const listeners = new Set<() => void>()
let nextId = 1
let snapshot: LoadingSnapshot = null

function publish() {
  const entries = [...active.values()]
  snapshot = entries.length ? entries[entries.length - 1] : null
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot() {
  return snapshot
}

export function startGlobalLoading(message = 'Cargando...') {
  const id = nextId++
  active.set(id, { id, message, percentage: null })
  publish()
  return id
}

export function updateGlobalLoading(id: number, message: string, percentage: number | null = null) {
  if (!active.has(id)) return
  active.set(id, { id, message, percentage: percentage === null ? null : Math.max(0, Math.min(100, Math.round(percentage))) })
  publish()
}

export function finishGlobalLoading(id: number) {
  if (active.delete(id)) publish()
}

export function GlobalLoadingOverlay() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  const [segundos, setSegundos] = useState(0)

  useEffect(() => {
    if (!state) {
      setSegundos(0)
      return
    }
    const inicio = Date.now()
    setSegundos(0)
    const timer = window.setInterval(() => {
      setSegundos(Math.floor((Date.now() - inicio) / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [state?.id])

  if (!state) return null

  const percentage = state.percentage
  const uploading = percentage !== null
  const mostrarPaciencia = !uploading && segundos >= 4

  return (
    <div className="a-global-loading" role="dialog" aria-modal="true" aria-live="polite" aria-label={state.message}>
      <div className="a-global-loading__card">
        <img
          className="a-global-loading__gif"
          src={mostrarPaciencia ? '/paciencia.gif' : '/loading.gif'}
          alt={mostrarPaciencia ? 'Muestra paciencia' : ''}
          aria-hidden="true"
        />
        {uploading ? (
          <>
            <strong className="a-global-loading__label">Subiendo... {percentage ?? 0}%</strong>
            <div className="a-global-loading__track" role="progressbar" aria-label="Progreso real de subida" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage ?? 0}>
              <span style={{ width: `${percentage ?? 0}%` }} />
            </div>
          </>
        ) : (
          <strong className="a-global-loading__label">
            {mostrarPaciencia ? 'Muestra paciencia…' : (state.message || 'Cargando...')}
          </strong>
        )}
      </div>
    </div>
  )
}
