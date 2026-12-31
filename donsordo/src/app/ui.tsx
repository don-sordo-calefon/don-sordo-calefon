import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useGrabadora } from './media'
import { clp, type Estado } from './types'
import { IcCalefon, IcCerrar, IcVolver } from './icons'
import { usePrefs } from './preferences'

export function AppBar({ titulo, sub, avatar, accion }: { titulo: string; sub?: string; avatar?: string; accion?: ReactNode }) {
  return (
    <header className="a-bar">
      <div className="a-bar__izq">
        {avatar ? <img className="a-bar__avatar" src={avatar} alt="" style={{ width: 72, height: 72, borderRadius: 20, objectFit: 'cover' }} /> : null}
        <div className="a-bar__txt">
          {sub ? <span className="a-bar__sub">{sub}</span> : null}
          <h1 className="a-bar__titulo">{titulo}</h1>
        </div>
      </div>
      {accion}
    </header>
  )
}

export type ItemNav = { id: string; etiqueta: string; icono: ReactNode; badge?: number }

export function BottomNav({ items, activo, onIr }: { items: ItemNav[]; activo: string; onIr: (id: string) => void }) {
  return (
    <nav className="a-nav" aria-label="Navegación principal">
      {items.map((it) => (
        <button key={it.id} type="button" className={`a-nav__item ${activo === it.id ? 'is-activo' : ''}`} onClick={() => onIr(it.id)} aria-current={activo === it.id ? 'page' : undefined}>
          <span className="a-nav__ico">{it.icono}{it.badge ? <i className="a-nav__badge">{it.badge}</i> : null}</span>
          <span className="a-nav__lbl">{it.etiqueta}</span>
        </button>
      ))}
    </nav>
  )
}

const ETIQUETAS: Record<Estado, string> = {
  enviada: 'En revisión', respondida: 'Cotización lista', aceptada: 'Aceptada', rechazada: 'Rechazada', pagada: 'Pagada',
}

export function ChipEstado({ estado }: { estado: Estado }) {
  return <span className={`a-chip a-chip--${estado}`}>{ETIQUETAS[estado]}</span>
}

export function useAviso() {
  const [texto, setTexto] = useState<string | null>(null)
  const ref = useRef<number | null>(null)
  const mostrar = useCallback((t: string) => {
    setTexto(t)
    if (ref.current) window.clearTimeout(ref.current)
    ref.current = window.setTimeout(() => setTexto(null), 3400)
  }, [])
  useEffect(() => () => { if (ref.current) window.clearTimeout(ref.current) }, [])
  const nodo = texto ? <div className="a-toast" role="status">{texto}</div> : null
  return { mostrar, nodo }
}

export function Hoja({ abierta, onCerrar, titulo, children }: { abierta: boolean; onCerrar: () => void; titulo: string; children: ReactNode }) {
  useEffect(() => {
    if (!abierta) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [abierta])
  if (!abierta) return null
  return (
    <div className="a-hoja-fondo" onClick={onCerrar} role="presentation">
      <div className="a-hoja" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="a-hoja__asa" />
        <div className="a-hoja__cab">
          <h2>{titulo}</h2>
          <button type="button" className="a-cerrar" onClick={onCerrar} aria-label="Cerrar"><IcCerrar size={22} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export function Grabador({
  titulo, duracionMinima = 0, onCerrar, onUsar,
}: {
  titulo: string
  duracionMinima?: number
  onCerrar: () => void
  onUsar: (blob: Blob, mime: string, seg: number) => void | Promise<void>
}) {
  const g = useGrabadora()
  const { prefs } = usePrefs()
  const scale = prefs.fontSize === 'muy-grande' ? 1.25 : prefs.fontSize === 'grande' ? 1.12 : 1
  const arrancado = useRef(false)
  const [url, setUrl] = useState<string | null>(null)
  const [archivoError, setArchivoError] = useState('')
  const [errorEnvio, setErrorEnvio] = useState('')
  const [enviando, setEnviando] = useState(false)
  const archivoRef = useRef<HTMLInputElement | null>(null)

  const usarVideo = async () => {
    if (!g.blob || enviando) return
    setEnviando(true); setErrorEnvio('')
    try { await onUsar(g.blob, g.mime, Math.floor(g.seg)) }
    catch (error) { setErrorEnvio(error instanceof Error ? error.message : 'No se pudo subir el video. Toca “Intentar de nuevo”.') }
    finally { setEnviando(false) }
  }

  useEffect(() => {
    if (arrancado.current) return
    arrancado.current = true
    g.iniciar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!g.blob) { setUrl(null); return }
    const u = URL.createObjectURL(g.blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [g.blob])

  const esFrontal = g.camara === 'user'
  const neon = {
    textShadow: '0 0 8px #ff6b1a, 0 0 14px #ff6b1a, 0 0 22px #ff6b1a',
  } as React.CSSProperties

  return (
    <div className="a-grabador" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="a-grabador__lienzo">
        {g.fase === 'listo' && url ? (
          <video key={`listo-${url}`} className="a-grabador__cam" src={url} controls autoPlay playsInline />
        ) : (
          <video
            key={`cam-${g.camara}`}
            className={`a-grabador__cam ${esFrontal ? 'a-cam-espejo' : ''}`}
            ref={g.videoRef}
            muted
            playsInline
          />
        )}

        {/* ÚNICO contador REC visible */}
        {g.fase === 'grabando' ? (
          <div
            className="a-grabador__rec"
            style={{
              background: 'rgba(0,0,0,0.6)',
              color: '#fff',
              padding: '8px 14px',
              borderRadius: 999,
              fontWeight: 800,
              fontSize: `${16 * scale}px`,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              letterSpacing: 1,
              boxShadow: '0 0 12px #ff6b1a, 0 0 24px #ff6b1a',
              border: '2px solid #ff6b1a',
            }}
          >
            <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#ff2d2d', display: 'inline-block', boxShadow: '0 0 10px #ff2d2d, 0 0 20px #ff2d2d' }} />
            <span>REC</span>
            <span style={{ fontWeight: 800 }}>{mmss(g.seg)}</span>
          </div>
        ) : null}

        <div className="a-grabador__velo" />
        <div className="a-grabador__top">
          <button type="button" className="a-redondo a-redondo--cristal" onClick={onCerrar} aria-label="Cerrar cámara">
            <IcCerrar size={22 * scale} />
          </button>
          <span className="a-grabador__titulo" style={{ fontSize: `${16 * scale}px` }}>{titulo}</span>
          <button
            type="button"
            onClick={() => void g.cambiarCamara()}
            aria-label="Cambiar cámara"
            title="Cambiar cámara"
            style={{
              background: '#ff6b1a',
              color: '#fff',
              border: 'none',
              borderRadius: '50%',
              width: 52 * scale,
              height: 52 * scale,
              fontSize: `${24 * scale}px`,
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              boxShadow: '0 0 12px #ff6b1a, 0 0 24px #ff6b1a',
            }}
          >
            🔄
          </button>
        </div>
      </div>

      <div className="a-grabador__panel" style={{ fontSize: `${15 * scale}px` }}>
        {g.fase === 'error' ? (
          <>
            <p className="a-grabador__error">{g.error}</p>
            <button type="button" className="a-btn a-btn--naranja a-btn--gigante" onClick={() => archivoRef.current?.click()}>
              Elegir video del celular
            </button>
            <input
              ref={archivoRef}
              type="file"
              accept="video/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) {
                  const probe = document.createElement('video')
                  const objectUrl = URL.createObjectURL(f)
                  probe.preload = 'metadata'
                  probe.onloadedmetadata = () => {
                    const seconds = Number.isFinite(probe.duration) ? Math.floor(probe.duration) : 0
                    URL.revokeObjectURL(objectUrl)
                    setArchivoError(seconds < duracionMinima ? `El video dura ${mmss(seconds)}. Debe durar al menos ${mmss(duracionMinima)}.` : '')
                    g.usarArchivo(f, seconds)
                  }
                  probe.onerror = () => { URL.revokeObjectURL(objectUrl); setArchivoError('No se pudo leer la duración del video. Elige otro archivo.'); g.usarArchivo(f, 0) }
                  probe.src = objectUrl
                }
              }}
            />
            <button type="button" className="a-btn a-btn--fantasma" onClick={g.reiniciar}>Reintentar cámara</button>
          </>
        ) : g.fase === 'listo' ? (
          <>
            <button type="button" className="a-btn a-btn--naranja a-btn--gigante" onClick={() => void usarVideo()} disabled={g.seg < duracionMinima || enviando}>
              {enviando ? 'Subiendo...' : errorEnvio ? 'Intentar de nuevo' : 'Usar este video'}
            </button>
            {errorEnvio || archivoError || g.seg < duracionMinima ? <p className="a-auth__error" role="alert">{errorEnvio || archivoError || `El video debe durar al menos ${mmss(duracionMinima)}.`}</p> : null}
            <button type="button" className="a-btn a-btn--fantasma" onClick={g.reiniciar}>Grabar de nuevo</button>
          </>
        ) : g.fase === 'preparado' ? (
          <>
            <p style={{ textAlign: 'center', marginBottom: 8, color: '#fff', fontWeight: 700, ...neon }}>
              {duracionMinima > 0 ? `Cuando estés listo, toca GRABAR. Mínimo ${mmss(duracionMinima)}.` : 'Cuando estés listo, toca GRABAR.'}
            </p>
            <button
              type="button"
              className="a-rec"
              onClick={g.empezarGrabacion}
              aria-label="Empezar a grabar"
              style={{ background: '#ff6b1a', width: 80 * scale, height: 80 * scale, boxShadow: '0 0 20px #ff6b1a, 0 0 40px #ff6b1a' }}
            >
              <span className="a-rec__cuadro" />
            </button>
            <span className="a-grabador__pista" style={{ color: '#fff', ...neon }}>Preparado para grabar</span>
          </>
        ) : g.fase === 'grabando' ? (
          <>
            <button
              type="button"
              className="a-rec"
              onClick={g.detener}
              disabled={g.seg < duracionMinima}
              aria-label="Detener grabación"
              style={{ width: 80 * scale, height: 80 * scale, boxShadow: '0 0 20px #ff6b1a, 0 0 40px #ff6b1a' }}
            >
              <span className="a-rec__cuadro" />
            </button>
            <span className="a-grabador__pista" style={{ color: '#fff', ...neon }}>
              {duracionMinima > 0 && g.seg < duracionMinima
                ? `Mínimo ${mmss(duracionMinima)} · ${mmss(g.seg)}`
                : 'Toca para terminar'}
            </span>
          </>
        ) : (
          <>
            <span className="a-grabador__pista" style={{ color: '#fff', ...neon }}>Abriendo cámara…</span>
          </>
        )}
      </div>
    </div>
  )
}

const RAPIDOS = [10000, 20000, 45000, 50000]

export function TecladoPrecio({ valor, onCambiar }: { valor: number; onCambiar: (n: number) => void }) {
  const agregar = (d: string) => {
    const texto = (String(valor) + d).replace(/^0+/, '')
    onCambiar(Math.min(9999999, Number(texto || '0')))
  }
  const borrar = () => onCambiar(Math.floor(valor / 10))
  return (
    <div className="a-teclado">
      <div className="a-precio" aria-live="polite">
        <span className="a-precio__lbl">Presupuesto</span>
        <strong className="a-precio__num">{clp(valor)}</strong>
      </div>
      <div className="a-rapidos">
        {RAPIDOS.map((r) => (
          <button key={r} type="button" className={`a-rapido ${valor === r ? 'is-activo' : ''}`} onClick={() => onCambiar(r)}>{clp(r)}</button>
        ))}
      </div>
      <div className="a-teclas">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'borrar'].map((t) => (
          <button key={t} type="button" className={`a-tecla ${t === 'borrar' ? 'a-tecla--borrar' : ''}`} onClick={() => (t === 'borrar' ? borrar() : agregar(t))} aria-label={t === 'borrar' ? 'Borrar un dígito' : t}>
            {t === 'borrar' ? '⌫' : t}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Vacio({ titulo, texto, icono }: { titulo: string; texto: string; icono?: ReactNode }) {
  return (
    <div className="a-vacio">
      <div className="a-vacio__ico">{icono ?? <IcCalefon size={44} />}</div>
      <h2>{titulo}</h2>
      <p>{texto}</p>
    </div>
  )
}

export function Volver({ onIr, texto = 'Volver' }: { onIr: () => void; texto?: string }) {
  return (
    <button type="button" className="a-volver" onClick={onIr}>
      <IcVolver size={20} /> {texto}
    </button>
  )
}
