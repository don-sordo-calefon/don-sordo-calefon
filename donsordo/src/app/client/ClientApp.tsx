import { usePrefs } from '../preferences'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useApp } from '../AppProvider'
import type { ClientProfile, Adjunto } from '../AppProvider'
import { DescargaVideo, Reproductor, VencimientoVideo } from '../media'
import { finishGlobalLoading, startGlobalLoading } from '../global-loading'
import { clp, hace, type Solicitud } from '../types'
import avatar from '../../assets/don-sordo-logo-original.png'
import { AppBar, BottomNav, ChipEstado, Grabador, Hoja, useAviso, Vacio, Volver } from '../ui'
import { authenticatedFetch } from '../supabase'
import {
  IcBandeja, IcCamara, IcCarrito, IcCheck, IcFlecha, IcInicio, IcMas, IcPlay, IcTienda,
} from '../icons'

type Tab = 'inicio' | 'solicitudes' | 'tienda' | 'pagos'
type VideoLocal = { blob: Blob; mime: string; seg: number; url: string }
type FotoLocal = { blob: Blob; mime: string; url: string }
type Direccion = { id: string; rut: string; address: string; latitude?: number | null; longitude?: number | null; label?: string }

export function ClientApp({ onRol, onSalir }: { onRol: () => void; onSalir: () => void }) {
  const { solicitudes, productos, recibos, crearSolicitud, decidir, user, checkoutReparacion, checkoutTienda, perfil, guardarPerfil, cargando, consultarPago, recargar } = useApp()
  const [tab, setTabState] = useState<Tab>('inicio')
  const setTab = (next: Tab) => {
    if (next !== tab) {
      const loadingId = startGlobalLoading('Cargando...')
      setTabState(next)
      window.setTimeout(() => finishGlobalLoading(loadingId), 250)
    } else setTabState(next)
  }
  const [detalle, setDetalle] = useState<string | null>(null)
  const [grabando, setGrabando] = useState(false)
  const [editarPerfil, setEditarPerfil] = useState(false)
  const [pagoRetorno, setPagoRetorno] = useState<'verificando' | 'confirmado' | 'pendiente' | null>(null)
  const aviso = useAviso()

  const [videos, setVideos] = useState<VideoLocal[]>([])
  const [fotos, setFotos] = useState<FotoLocal[]>([])
  const [enviando, setEnviando] = useState(false)
  const [errorEnvio, setErrorEnvio] = useState('')

  const [direcciones, setDirecciones] = useState<Direccion[]>([])
  const [direccionSel, setDireccionSel] = useState<Direccion | null>(null)
  const [ubicacionActiva, setUbicacionActiva] = useState<boolean>(Boolean(perfil?.latitude != null && perfil?.longitude != null))
  const [ubicacionMsg, setUbicacionMsg] = useState('')

  useEffect(() => {
    setUbicacionActiva(Boolean(perfil?.latitude != null && perfil?.longitude != null))
  }, [perfil?.latitude, perfil?.longitude])

  useEffect(() => {
    if (!perfil?.rut) return
    void (async () => {
      try {
        const r = await authenticatedFetch(`/api/addresses?rut=${encodeURIComponent(perfil.rut)}`)
        if (r.ok) {
          const j = await r.json()
          if (Array.isArray(j)) setDirecciones(j)
        }
      } catch {}
    })()
  }, [perfil?.rut])

  const activarUbicacion = () => {
    setUbicacionMsg('')
    if (!navigator.geolocation) { setUbicacionMsg('Tu navegador no soporta ubicación'); return }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await guardarPerfil({
            rut: perfil?.rut || '', nombres: perfil?.nombres || '', domicilio: perfil?.domicilio || '',
            banos: Number(perfil?.banos || 0), llavesAguaCaliente: Number(perfil?.llavesAguaCaliente || 0),
            latitude: pos.coords.latitude, longitude: pos.coords.longitude,
          })
          setUbicacionActiva(true)
          setUbicacionMsg('✓ Ubicación activada')
        } catch (e) {
          setUbicacionMsg(e instanceof Error ? e.message : 'No se pudo guardar ubicación')
        }
      },
      (err) => {
        if (err.code === 1) setUbicacionMsg('Permiso denegado. Activa la ubicación en el navegador.')
        else setUbicacionMsg('No se pudo obtener la ubicación.')
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    )
  }

  const desactivarUbicacion = async () => {
    setUbicacionMsg('')
    try {
      await guardarPerfil({
        rut: perfil?.rut || '', nombres: perfil?.nombres || '', domicilio: perfil?.domicilio || '',
        banos: Number(perfil?.banos || 0), llavesAguaCaliente: Number(perfil?.llavesAguaCaliente || 0),
        latitude: null, longitude: null,
      })
      setUbicacionActiva(false)
      setUbicacionMsg('✓ Ubicación desactivada')
    } catch (e) {
      setUbicacionMsg(e instanceof Error ? e.message : 'No se pudo desactivar')
    }
  }

  useEffect(() => {
    const orderId = new URLSearchParams(window.location.search).get('mp_order')
    if (!orderId || !/^[a-z\d-]{8,64}$/i.test(orderId)) return
    let activo = true
    let intentos = 0
    let temporizador: number | undefined
    setPagoRetorno('verificando')
    const limpiarParametro = () => {
      const url = new URL(window.location.href)
      url.searchParams.delete('mp_order')
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
    }
    const consultar = async () => {
      intentos += 1
      try {
        const pago = await consultarPago(orderId)
        if (!activo) return
        if (pago.estado === 'authorized') { setPagoRetorno('confirmado'); limpiarParametro(); await recargar().catch(() => {}); return }
        if (['failed', 'cancelled', 'refunded'].includes(pago.estado)) { setPagoRetorno('pendiente'); limpiarParametro(); return }
      } catch {}
      if (intentos >= 30) { if (activo) setPagoRetorno('pendiente'); limpiarParametro(); return }
      temporizador = window.setTimeout(() => void consultar(), 2000)
    }
    void consultar()
    return () => { activo = false; if (temporizador !== undefined) window.clearTimeout(temporizador) }
  }, [consultarPago, recargar])

  const abrirDetalle = (id: string) => { setDetalle(id); setTab('solicitudes') }
  const agregarVideo = (blob: Blob, mime: string, seg: number) => {
    if (videos.length >= 3) { aviso.mostrar('Máximo 3 videos'); return }
    const url = URL.createObjectURL(blob)
    setVideos((prev) => [...prev, { blob, mime, seg, url }])
    setGrabando(false); setErrorEnvio('')
  }
  const quitarVideo = (i: number) => {
    setVideos((prev) => { const copia = [...prev]; URL.revokeObjectURL(copia[i].url); copia.splice(i, 1); return copia })
  }
  const agregarFoto = (file: File) => {
    if (fotos.length >= 3) { aviso.mostrar('Máximo 3 fotos'); return }
    const url = URL.createObjectURL(file)
    setFotos((prev) => [...prev, { blob: file, mime: file.type || 'image/jpeg', url }])
  }
  const quitarFoto = (i: number) => {
    setFotos((prev) => { const copia = [...prev]; URL.revokeObjectURL(copia[i].url); copia.splice(i, 1); return copia })
  }

  const enviarSolicitud = async () => {
    if (videos.length === 0) { setErrorEnvio('Agrega al menos 1 video'); return }
    if (videos.some((v) => v.seg < 60)) { setErrorEnvio('Cada video debe durar al menos 1 minuto'); return }
    setEnviando(true); setErrorEnvio('')
    try {
      await recargar()
      const videosPayload = videos.map((v) => ({ blob: v.blob, mime: v.mime, seg: v.seg }))
      const fotosPayload = fotos.map((f) => ({ blob: f.blob, mime: f.mime }))
      const s = await crearSolicitud(videosPayload, fotosPayload, direccionSel?.id)
      videos.forEach((v) => URL.revokeObjectURL(v.url))
      fotos.forEach((f) => URL.revokeObjectURL(f.url))
      setVideos([]); setFotos([]); setDireccionSel(null)
      aviso.mostrar('Video enviado a Don Sordo')
      abrirDetalle(s.id)
    } catch (e) {
      setErrorEnvio(e instanceof Error ? e.message : 'No se pudo enviar la solicitud')
    } finally { setEnviando(false) }
  }

  const decidirSolicitud = async (id: string, estado: 'aceptada' | 'rechazada') => {
    await decidir(id, estado)
    aviso.mostrar(estado === 'aceptada' ? '¡Presupuesto aceptado!' : 'Presupuesto rechazado')
  }
  const pagarReparacion = async (id: string) => {
    try { window.location.assign((await checkoutReparacion(id)).url) }
    catch (error) { aviso.mostrar(error instanceof Error ? error.message : 'No se pudo iniciar el pago') }
  }
  const pagarTienda = async (items: Array<{ id: string; cantidad: number }>) => {
    try { window.location.assign((await checkoutTienda(items)).url) }
    catch (error) { aviso.mostrar(error instanceof Error ? error.message : 'No se pudo iniciar el pago') }
  }

  const perfilIncompleto = !perfil || !perfil.rut.trim() || !perfil.nombres.trim() || !perfil.domicilio.trim() || perfil.banos === '' || perfil.llavesAguaCaliente === ''
  if (user.role === 'cliente' && !cargando && perfilIncompleto) return <PerfilCliente inicial={perfil} guardar={guardarPerfil} />

  const nav = (
    <BottomNav activo={tab} onIr={(id) => { setDetalle(null); setTab(id as Tab) }} items={[
      { id: 'inicio', etiqueta: 'Inicio', icono: <IcInicio size={24} /> },
      { id: 'solicitudes', etiqueta: 'Solicitudes', icono: <IcCamara size={24} />, badge: solicitudes.filter((s) => s.estado === 'respondida').length },
      { id: 'tienda', etiqueta: 'Tienda', icono: <IcTienda size={24} /> },
      { id: 'pagos', etiqueta: 'Mis pagos', icono: <span aria-hidden="true">$</span> },
    ]} />
  )
  const mostrarCompositor = videos.length > 0 || fotos.length > 0

  return (
    <div className="a-app">
      {tab === 'inicio' ? (
        <Inicio
          solicitudes={solicitudes}
          onGrabar={() => setGrabando(true)}
          onVer={abrirDetalle}
          onIr={setTab}
          onRol={onRol}
          onSalir={onSalir}
          onPerfil={() => setEditarPerfil(true)}
          nombre={perfil?.nombres || user.name}
          esAdmin={user.role !== 'cliente'}
          ubicacionActiva={ubicacionActiva}
          onActivarUbicacion={activarUbicacion}
          onDesactivarUbicacion={desactivarUbicacion}
          ubicacionMsg={ubicacionMsg}
        />
      ) : null}

      {tab === 'solicitudes' ? (
        detalle ? (
          <Detalle solicitud={solicitudes.find((s) => s.id === detalle)} onVolver={() => setDetalle(null)} onGrabar={() => setGrabando(true)} onDecidir={decidirSolicitud} onPagar={pagarReparacion} />
        ) : (
          <Lista solicitudes={solicitudes} onGrabar={() => setGrabando(true)} onVer={abrirDetalle} />
        )
      ) : null}

      {tab === 'tienda' ? <Tienda productos={productos} recibos={recibos} onAviso={aviso.mostrar} onCheckout={pagarTienda} /> : null}
      {tab === 'pagos' ? <PagosCliente recibos={recibos} /> : null}

      {pagoRetorno ? <div className={`a-resultado ${pagoRetorno === 'confirmado' ? 'a-resultado--ok' : pagoRetorno === 'pendiente' ? 'a-resultado--no' : ''}`} role="status" aria-live="polite">
        <b>{pagoRetorno === 'confirmado' ? 'Pago Exitoso' : pagoRetorno === 'verificando' ? 'Verificando pago…' : 'Pago aún no confirmado'}</b>
      </div> : null}

      {nav}

      {grabando ? <Grabador titulo="Graba el problema de tu calefón" duracionMinima={60} onCerrar={() => setGrabando(false)} onUsar={agregarVideo} /> : null}

      {mostrarCompositor ? (
        <Hoja abierta onCerrar={() => {}} titulo="Preparar solicitud">
          {direcciones.length > 1 ? (
            <div className="a-bloque">
              <h2 className="a-bloque__titulo"><span>📍</span> Dirección de la visita</h2>
              <select value={direccionSel?.id || ''} onChange={(e) => { const d = direcciones.find((x) => x.id === e.target.value) || null; setDireccionSel(d) }} style={{ width: '100%', padding: 10, borderRadius: 10 }}>
                <option value="">Usar dirección del perfil ({perfil?.domicilio})</option>
                {direcciones.map((d) => <option key={d.id} value={d.id}>{d.label ? `${d.label}: ` : ''}{d.address}</option>)}
              </select>
            </div>
          ) : null}

          <div className="a-bloque">
            <h2 className="a-bloque__titulo"><span>🎥</span> Videos ({videos.length}/3)</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
              {videos.map((v, i) => (
                <div key={i} style={{ position: 'relative', width: 140 }}>
                  <video src={v.url} style={{ width: '100%', borderRadius: 12 }} controls />
                  <button type="button" onClick={() => quitarVideo(i)} style={{ position: 'absolute', top: 4, right: 4, background: '#e74c3c', color: '#fff', border: 'none', borderRadius: '50%', width: 28, height: 28, cursor: 'pointer' }}>✕</button>
                </div>
              ))}
            </div>
            {videos.length < 3 ? <button type="button" className="a-btn a-btn--fantasma" onClick={() => setGrabando(true)}>+ Agregar otro video (60s mínimo)</button> : null}
          </div>

          <div className="a-bloque">
            <h2 className="a-bloque__titulo"><span>📷</span> Fotos ({fotos.length}/3)</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
              {fotos.map((f, i) => (
                <div key={i} style={{ position: 'relative', width: 100 }}>
                  <img src={f.url} alt="" style={{ width: '100%', borderRadius: 12 }} />
                  <button type="button" onClick={() => quitarFoto(i)} style={{ position: 'absolute', top: 4, right: 4, background: '#e74c3c', color: '#fff', border: 'none', borderRadius: '50%', width: 24, height: 24, cursor: 'pointer' }}>✕</button>
                </div>
              ))}
            </div>
            {fotos.length < 3 ? <label className="a-btn a-btn--fantasma" style={{ cursor: 'pointer' }}>+ Agregar foto del daño<input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) agregarFoto(f) }} /></label> : null}
          </div>

          {errorEnvio ? <p className="a-auth__error" role="alert">{errorEnvio}</p> : null}
          <button type="button" className="a-btn a-btn--naranja a-btn--gigante" onClick={() => void enviarSolicitud()} disabled={enviando || videos.length === 0}>
            {enviando ? 'Subiendo...' : `Enviar solicitud (${videos.length} video${videos.length === 1 ? '' : 's'}, ${fotos.length} foto${fotos.length === 1 ? '' : 's'})`}
          </button>
        </Hoja>
      ) : null}

      {editarPerfil ? <Hoja abierta onCerrar={() => setEditarPerfil(false)} titulo="Mi perfil">
        <PerfilCliente inicial={perfil} compacta guardar={async (value) => { await guardarPerfil(value); setEditarPerfil(false); aviso.mostrar('Perfil actualizado') }} />
      </Hoja> : null}
      {aviso.nodo}
    </div>
  )
}

/* ---------------- Inicio con tarjeta de ubicación ---------------- */

function Inicio({ solicitudes, onGrabar, onVer, onIr, onRol, onSalir, onPerfil, nombre, esAdmin, ubicacionActiva, onActivarUbicacion, onDesactivarUbicacion, ubicacionMsg }: {
  solicitudes: Solicitud[]; onGrabar: () => void; onVer: (id: string) => void; onIr: (t: Tab) => void
  onRol: () => void; onSalir: () => void; onPerfil: () => void; nombre: string; esAdmin: boolean
  ubicacionActiva: boolean; onActivarUbicacion: () => void; onDesactivarUbicacion: () => void; ubicacionMsg: string
}) {
  const ultima = solicitudes[0]
  const pendientes = solicitudes.filter((s) => s.estado === 'respondida').length
  return (
    <>
      <AppBar sub={`Hola, ${nombre.split(' ')[0]}`} titulo="¿Qué le pasa a tu calefón?" avatar={avatar} accion={<div className="a-head-actions">
        {esAdmin ? <button type="button" className="a-rol-btn" onClick={onRol} aria-label="Abrir panel técnico">🔧 Técnico</button> : null}
        <button type="button" className="a-rol-btn" onClick={onPerfil}>Mi perfil</button>
        <button type="button" className="a-rol-btn" onClick={onSalir}>Salir</button>
      </div>} />
      <main className="a-main">
        <section className="a-bloque" style={{
          padding: 16, marginBottom: 14,
          background: ubicacionActiva ? 'rgba(24,161,80,0.12)' : 'rgba(231,76,60,0.12)',
          border: `2px solid ${ubicacionActiva ? '#18a150' : '#e74c3c'}`,
          borderRadius: 18,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <div>
              <b style={{ fontSize: 16 }}>{ubicacionActiva ? '🟢 Ubicación activada' : '🔴 Ubicación desactivada'}</b>
              <p style={{ margin: '4px 0 0 0', fontSize: 13, opacity: 0.8 }}>El técnico sabrá dónde está tu domicilio.</p>
            </div>
            <button
              type="button"
              onClick={ubicacionActiva ? onDesactivarUbicacion : onActivarUbicacion}
              style={{
                background: ubicacionActiva ? '#e74c3c' : '#18a150',
                color: '#fff',
                border: 'none',
                borderRadius: 999,
                padding: '12px 18px',
                fontWeight: 800,
                fontSize: 14,
                cursor: 'pointer',
                boxShadow: `0 0 12px ${ubicacionActiva ? '#e74c3c' : '#18a150'}`,
                minWidth: 120,
              }}
            >
              {ubicacionActiva ? 'Desactivar' : 'Activar'}
            </button>
          </div>
          {ubicacionMsg ? <p style={{ marginTop: 8, fontSize: 13, fontWeight: 700 }}>{ubicacionMsg}</p> : null}
        </section>

        <section className="a-hero">
          <span className="a-hero__sello">100% visual</span>
          <div className="a-hero__fila">
            <h2 className="a-hero__titulo">Graba el problema <em>de tu calefón</em></h2>
            <div className="a-hero__arte" aria-hidden="true">
              <span className="a-hero__burbuja a-hero__burbuja--1" />
              <span className="a-hero__burbuja a-hero__burbuja--2" />
              <svg viewBox="0 0 120 150" className="a-hero__calefon">
                <rect x="16" y="10" width="88" height="130" rx="24" fill="#fff" />
                <rect x="28" y="24" width="64" height="58" rx="14" fill="#071a33" opacity="0.07" />
                <path d="M60 33c9 10 14 17 14 24a14 14 0 0 1-28 0c0-7 5-14 14-24Z" fill="#ff6b1a" />
                <path d="M60 47c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11Z" fill="#ffc9a6" />
                <circle cx="60" cy="103" r="9" fill="#071a33" opacity="0.12" />
                <path d="M48 124h24" stroke="#071a33" strokeWidth="5" strokeLinecap="round" opacity="0.18" />
              </svg>
            </div>
          </div>
          <p className="a-hero__texto">Sin llamadas, sin audios. Solo un video.</p>
          <button type="button" className="a-cta" onClick={onGrabar}>
            <span className="a-cta__ico"><IcCamara size={30} /></span>
            <span className="a-cta__txt"><b>GRABAR PROBLEMA</b><small>Video de mínimo 1 minuto</small></span>
            <IcFlecha size={26} />
          </button>
        </section>

        {ultima ? (
          <button type="button" className="a-ultima" onClick={() => onVer(ultima.id)}>
            <span className="a-ultima__ico">{ultima.estado === 'respondida' ? <IcPlay size={22} /> : <IcCamara size={22} />}</span>
            <span className="a-ultima__txt">
              <span className="a-ultima__lbl">Tu última solicitud · {hace(ultima.creadaEn)}</span>
              <b>
                {ultima.estado === 'enviada' && 'Don Sordo está viendo tu video'}
                {ultima.estado === 'respondida' && '¡Tienes una cotización nueva!'}
                {ultima.estado === 'aceptada' && 'Presupuesto aceptado'}
                {ultima.estado === 'rechazada' && 'Presupuesto rechazado'}
              </b>
            </span>
            <ChipEstado estado={ultima.estado} />
          </button>
        ) : null}

        <div className="a-accesos">
          <button type="button" className="a-acceso" onClick={() => onIr('solicitudes')}>
            <span className="a-acceso__ico"><IcBandeja size={26} />{pendientes > 0 ? <i className="a-acceso__punto">{pendientes}</i> : null}</span>
            <b>Mis solicitudes</b><small>{solicitudes.length} en total</small>
          </button>
          <button type="button" className="a-acceso" onClick={() => onIr('tienda')}>
            <span className="a-acceso__ico a-acceso__ico--naranja"><IcTienda size={26} /></span>
            <b>Tienda de repuestos</b><small>Envío a todo Chile</small>
          </button>
        </div>
      </main>
    </>
  )
}

/* ---------------- Lista ---------------- */

function Lista({ solicitudes, onGrabar, onVer }: { solicitudes: Solicitud[]; onGrabar: () => void; onVer: (id: string) => void }) {
  return (
    <>
      <AppBar sub="Historial" titulo="Mis solicitudes" />
      <main className="a-main">
        {solicitudes.length === 0 ? (
          <>
            <Vacio titulo="Aún no grabas tu problema" texto="Graba un video corto mostrando el calefón y Don Sordo lo revisa." />
            <button type="button" className="a-btn a-btn--naranja a-btn--gigante" onClick={onGrabar}><IcCamara size={24} /> GRABAR PROBLEMA</button>
          </>
        ) : (
          <div className="a-lista">
            {solicitudes.map((s) => (
              <button key={s.id} type="button" className="a-sol" onClick={() => onVer(s.id)}>
                <span className="a-sol__miniatura"><IcPlay size={20} /></span>
                <span className="a-sol__cuerpo">
                  <span className="a-sol__top"><b>Solicitud #{s.id.slice(-4).toUpperCase()}</b><ChipEstado estado={s.estado} /></span>
                  <small>{hace(s.creadaEn)}{s.precio ? ` · ${clp(s.precio)}` : ' · esperando respuesta'}</small>
                </span>
                <IcFlecha size={20} />
              </button>
            ))}
            <button type="button" className="a-btn a-btn--naranja" onClick={onGrabar}><IcCamara size={22} /> Grabar otro problema</button>
          </div>
        )}
      </main>
    </>
  )
}

/* ---------------- Detalle ---------------- */

function Detalle({ solicitud, onVolver, onGrabar, onDecidir, onPagar }: {
  solicitud?: Solicitud & { adjuntos?: Adjunto[] }
  onVolver: () => void; onGrabar: () => void; onDecidir: (id: string, estado: 'aceptada' | 'rechazada') => void; onPagar: (id: string) => void
}) {
  const [efectivo, setEfectivo] = useState(false)
  useEffect(() => {
    if (!solicitud) return
    try { setEfectivo(localStorage.getItem(`cash_${solicitud.id}`) === '1') } catch {}
  }, [solicitud?.id])

  if (!solicitud) return (<main className="a-main"><Volver onIr={onVolver} /><Vacio titulo="Solicitud no encontrada" texto="Vuelve al historial para ver tus videos." /></main>)
  const pagarEfectivo = () => { try { localStorage.setItem(`cash_${solicitud.id}`, '1') } catch {}; setEfectivo(true) }
  const cambiarAMercadoPago = () => { try { localStorage.removeItem(`cash_${solicitud.id}`) } catch {}; setEfectivo(false) }
  const adjuntos = (solicitud.adjuntos || []) as Adjunto[]
  const adjVideos = adjuntos.filter((a) => a.kind === 'video')
  const adjFotos = adjuntos.filter((a) => a.kind === 'photo')

  return (
    <>
      <AppBar sub={`Solicitud #${solicitud.id.slice(-4).toUpperCase()}`} titulo="Tu reparación" />
      <main className="a-main">
        <Volver onIr={onVolver} />
        <section className="a-bloque">
          <h2 className="a-bloque__titulo"><span>1</span> Tu video</h2>
          <Reproductor videoId={solicitud.videoCliente} />
          <VencimientoVideo venceEn={solicitud.videoVenceEn} />
          <DescargaVideo videoId={solicitud.videoCliente} />
          <p className="a-bloque__pie">Enviado {hace(solicitud.creadaEn)} · <ChipEstado estado={solicitud.estado} /></p>
        </section>

        {adjVideos.length > 1 ? (
          <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>🎥</span> Videos adicionales ({adjVideos.length - 1})</h2>
            {adjVideos.slice(1).map((a, i) => (
              <div key={a.mediaId} style={{ marginBottom: 14 }}>
                <p className="a-bloque__pie">Video {i + 2}</p>
                <Reproductor videoId={a.mediaId} />
              </div>
            ))}
          </section>
        ) : null}

        {adjFotos.length > 0 ? (
          <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>📷</span> Fotos del daño ({adjFotos.length})</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 10 }}>
              {adjFotos.map((f) => <FotoAdjunta key={f.mediaId} mediaId={f.mediaId} />)}
            </div>
          </section>
        ) : null}

        {solicitud.estado === 'enviada' ? (
          <section className="a-espera">
            <div className="a-espera__puntos"><i /><i /><i /></div>
            <b>Don Sordo está revisando tu video</b>
            <p>Te avisaremos aquí mismo cuando mande su diagnóstico en señas.</p>
          </section>
        ) : null}

        {solicitud.videoTecnico ? (
          <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>2</span> Respuesta de Don Sordo</h2>
            <Reproductor videoId={solicitud.videoTecnico} />
            <VencimientoVideo venceEn={solicitud.respuestaVenceEn} />
            <DescargaVideo videoId={solicitud.videoTecnico} />
            <p className="a-bloque__pie">Explicación en Lengua de Señas Chilena</p>
          </section>
        ) : null}

        {solicitud.precio ? (
          <section className="a-cotizacion">
            <span className="a-cotizacion__lbl">Presupuesto final</span>
            <strong className="a-cotizacion__num">{clp(solicitud.precio)}</strong>
            <span className="a-cotizacion__nota">Domicilio {clp(solicitud.visitaDomicilio ?? 0)} · reparación {clp(solicitud.precioReparacion ?? solicitud.precio)}</span>

            {solicitud.estado === 'respondida' ? (
              <div className="a-decision">
                <button type="button" className="a-decision__btn a-decision__btn--si" onClick={() => onDecidir(solicitud.id, 'aceptada')}><IcCheck size={30} /> ACEPTAR</button>
                <button type="button" className="a-decision__btn a-decision__btn--no" onClick={() => onDecidir(solicitud.id, 'rechazada')}><IcCerrarSimple /> RECHAZAR</button>
              </div>
            ) : null}

            {solicitud.estado === 'aceptada' ? (
              <div className="a-resultado a-resultado--ok">
                <IcCheck size={34} /><b>Presupuesto aceptado</b>
                {efectivo ? (
                  <><span>Pagas en efectivo al técnico</span><button type="button" className="a-btn a-btn--fantasma" onClick={cambiarAMercadoPago}>Cambiar a Mercado Pago</button></>
                ) : (
                  <><span>Elige cómo pagar</span>
                    <button type="button" className="a-btn a-btn--naranja a-btn--gigante" onClick={pagarEfectivo}>PAGAR EN EFECTIVO AL TÉCNICO</button>
                    <button type="button" className="a-btn a-btn--fantasma a-btn--gigante" onClick={() => onPagar(solicitud.id)}>PAGAR CON MERCADO PAGO</button>
                  </>
                )}
              </div>
            ) : null}

            {solicitud.estado === 'pagada' ? <div className="a-resultado a-resultado--ok"><IcCheck size={34} /><b>Pago confirmado</b><span>Don Sordo coordinará la visita contigo.</span></div> : null}
            {solicitud.estado === 'rechazada' ? (
              <div className="a-resultado a-resultado--no"><IcCerrarSimple /><b>Presupuesto rechazado</b><span>Puedes grabar un video nuevo cuando quieras.</span><button type="button" className="a-btn a-btn--fantasma" onClick={onGrabar}><IcCamara size={20} /> Grabar otro video</button></div>
            ) : null}
          </section>
        ) : null}
      </main>
    </>
  )
}

function FotoAdjunta({ mediaId }: { mediaId: string }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let vivo = true
    void (async () => {
      try { const r = await authenticatedFetch(`/api/media/${encodeURIComponent(mediaId)}/url`); if (r.ok) { const j = await r.json(); if (vivo) setUrl(j.url) } } catch {}
    })()
    return () => { vivo = false }
  }, [mediaId])
  if (!url) return <div style={{ aspectRatio: '1 / 1', background: '#eee', borderRadius: 12 }} />
  return <img src={url} alt="" style={{ width: '100%', borderRadius: 12, objectFit: 'cover' }} />
}

function IcCerrarSimple() {
  return (<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>)
}

/* ---------------- PerfilCliente (mejorado) ---------------- */

function PerfilCliente({ inicial, guardar, compacta = false }: { inicial: ClientProfile | null; guardar: (value: ClientProfile) => Promise<void>; compacta?: boolean }) {
  const { prefs, update } = usePrefs()
  const [rut, setRut] = useState(inicial?.rut || '')
  const [nombres, setNombres] = useState(inicial?.nombres || '')
  const [domicilio, setDomicilio] = useState(inicial?.domicilio || '')
  const [banos, setBanos] = useState(inicial?.banos === '' || inicial?.banos === undefined ? '' : String(inicial.banos))
  const [llaves, setLlaves] = useState(inicial?.llavesAguaCaliente === '' || inicial?.llavesAguaCaliente === undefined ? '' : String(inicial.llavesAguaCaliente))
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setGuardando(true); setError('')
    try {
      await guardar({ rut, nombres, domicilio, banos: Number(banos), llavesAguaCaliente: Number(llaves), latitude: inicial?.latitude ?? null, longitude: inicial?.longitude ?? null })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar el perfil')
    } finally { setGuardando(false) }
  }

  return (
    <main className={`a-main ${compacta ? 'a-profile-main--compact' : ''}`}>
      {!compacta ? <AppBar sub="Datos del domicilio" titulo="Completa tu perfil" /> : null}
      <form className="a-profile-form" onSubmit={(event) => void submit(event)}>
        <div className="a-bloque" style={{ padding: 18, marginBottom: 14 }}>
          <h2 className="a-bloque__titulo"><span>👤</span> Datos personales</h2>
          <label className="a-form__campo"><span>RUT</span><input required maxLength={12} value={rut} onChange={(e) => setRut(e.target.value)} placeholder="12.345.678-5" /></label>
          <label className="a-form__campo"><span>Nombres y apellidos</span><input required maxLength={191} value={nombres} onChange={(e) => setNombres(e.target.value)} /></label>
          <label className="a-form__campo"><span>Domicilio / dirección</span><textarea required maxLength={500} rows={3} value={domicilio} onChange={(e) => setDomicilio(e.target.value)} /></label>
          <div className="a-profile-form__fila">
            <label className="a-form__campo"><span>Baños</span><input required type="number" min="0" max="30" step="1" value={banos} onChange={(e) => setBanos(e.target.value)} /></label>
            <label className="a-form__campo"><span>Llaves agua caliente</span><input required type="number" min="0" max="30" step="1" value={llaves} onChange={(e) => setLlaves(e.target.value)} /></label>
          </div>
        </div>

        <div className="a-bloque" style={{ padding: 18, marginBottom: 14 }}>
          <h2 className="a-bloque__titulo"><span>⚙</span> Accesibilidad</h2>
          <label className="a-form__campo"><span>Tamaño de letra</span>
            <select value={prefs.fontSize} onChange={(e) => update({ fontSize: e.target.value as any })}>
              <option value="normal">Normal</option><option value="grande">Grande</option><option value="muy-grande">Muy grande</option>
            </select>
          </label>
          <label className="a-form__campo"><span>Modo daltónico</span>
            <select value={prefs.colorMode} onChange={(e) => update({ colorMode: e.target.value as any })}>
              <option value="normal">Normal</option><option value="daltonico">Daltónico</option>
            </select>
          </label>
          <label className="a-form__campo"><span>Apariencia</span>
            <select value={prefs.appearance} onChange={(e) => update({ appearance: e.target.value as any })}>
              <option value="normal">Original</option>
              <option value="glass">Glassmorfismo claro</option>
              <option value="glass-dark">Glassmorfismo oscuro</option>
              <option value="darth">Darth Vader</option>
              <option value="orange">Naranja neón</option>
            </select>
          </label>
          <button type="button" className="a-btn a-btn--naranja a-btn--gigante" onClick={() => update({})}>Aplicar accesibilidad</button>
          <button type="button" className="a-btn a-btn--fantasma" onClick={async () => {
            const { pedirPermisoNotificaciones } = await import('../notifications')
            await pedirPermisoNotificaciones()
            if ('vibrate' in navigator) navigator.vibrate([200, 100, 200])
            alert('Notificaciones y vibración activadas')
          }}>🔔 Activar notificaciones y vibración</button>
        </div>

        {error ? <p className="a-auth__error" role="alert">{error}</p> : null}
        <button className="a-btn a-btn--naranja a-btn--gigante" type="submit" disabled={guardando}>{guardando ? 'Guardando…' : inicial ? 'Guardar perfil' : 'Continuar'}</button>
      </form>
    </main>
  )
}

function PagosCliente({ recibos }: { recibos: ReturnType<typeof useApp>['recibos'] }) {
  return <>
    <AppBar sub="Historial de cobros" titulo="Mis pagos" />
    <main className="a-main">
      <p className="a-bloque__pie">Consulta y descarga tus comprobantes simplificados. No son boletas tributarias SII.</p>
      {recibos.length ? <section className="a-bloque a-receipts">
        {recibos.map((recibo) => <a className="a-receipt-link" key={recibo.id} href={`/api/receipts/${encodeURIComponent(recibo.id)}.pdf`}>
          <span>{recibo.codigo} · {clp(recibo.monto)} · {new Date(recibo.fecha).toLocaleDateString('es-CL')}</span><b>Descargar PDF</b>
        </a>)}
      </section> : <Vacio titulo="Aún no tienes pagos" texto="Tus comprobantes aparecerán aquí después de confirmar un pago." icono={<span aria-hidden="true">$</span>} />}
    </main>
  </>
}

/* ---------------- Tienda ---------------- */

function Tienda({ productos, recibos, onAviso, onCheckout }: {
  productos: ReturnType<typeof useApp>['productos']; recibos: ReturnType<typeof useApp>['recibos']
  onAviso: (t: string) => void; onCheckout: (items: Array<{ id: string; cantidad: number }>) => Promise<void>
}) {
  const [carrito, setCarrito] = useState<Record<string, number>>({})
  const [abierto, setAbierto] = useState(false)
  const items = useMemo(() => productos.filter((p) => carrito[p.id]).map((p) => ({ ...p, cantidad: carrito[p.id] })), [productos, carrito])
  const unidades = items.reduce((a, i) => a + i.cantidad, 0)
  const total = items.reduce((a, i) => a + i.precio * i.cantidad, 0)
  const sumar = (id: string) => setCarrito((c) => {
    const producto = productos.find((p) => p.id === id)
    if (!producto || (c[id] ?? 0) >= producto.stock) return c
    return { ...c, [id]: (c[id] ?? 0) + 1 }
  })

  return (
    <>
      <AppBar sub="Repuestos originales" titulo="Tienda" accion={
        <button type="button" className="a-carrito-btn" onClick={() => setAbierto(true)} aria-label="Ver carrito">
          <IcCarrito size={24} />{unidades > 0 ? <i>{unidades}</i> : null}
        </button>
      } />
      <main className="a-main a-main--tienda">
        {productos.length === 0 ? <Vacio titulo="Tienda vacía" texto="Don Sordo todavía no publica repuestos." /> : (
          <div className="a-productos">
            {productos.map((p) => (
              <article key={p.id} className="a-producto">
                <div className="a-producto__foto">
                  <img src={p.foto} alt={p.nombre} loading="lazy" />
                  {carrito[p.id] ? <span className="a-producto__cant">{carrito[p.id]}</span> : null}
                </div>
                <div className="a-producto__cuerpo">
                  <h3>{p.nombre}</h3>
                  <small>{p.marca || 'Marca por confirmar'} · {p.stock > 0 ? `${p.stock} disponibles` : 'Agotado'}</small>
                  <div className="a-producto__fila">
                    <strong>{clp(p.precio)}</strong>
                    <button type="button" className="a-mas" disabled={p.stock <= 0 || (carrito[p.id] || 0) >= p.stock} onClick={() => sumar(p.id)} aria-label={`Agregar ${p.nombre}`}><IcMas size={22} /></button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {unidades > 0 ? (
        <button type="button" className="a-barra-carro" onClick={() => setAbierto(true)}>
          <span className="a-barra-carro__num">{unidades}</span>
          <span className="a-barra-carro__txt"><small>Total</small><b>{clp(total)}</b></span>
          <span className="a-barra-carro__cta">Ver carrito</span>
        </button>
      ) : null}

      <Hoja abierta={abierto} onCerrar={() => setAbierto(false)} titulo="Tu carrito">
        {items.length === 0 ? <p className="a-hoja__vacio">Todavía no agregas repuestos.</p> : (
          <>
            <ul className="a-carro-lista">
              {items.map((i) => (
                <li key={i.id}>
                  <img src={i.foto} alt="" />
                  <span><b>{i.nombre}</b><small>{i.cantidad} × {clp(i.precio)}</small></span>
                  <strong>{clp(i.cantidad * i.precio)}</strong>
                </li>
              ))}
            </ul>
            <div className="a-carro-total"><span>Total</span><strong>{clp(total)}</strong></div>
            <button type="button" className="a-btn a-btn--naranja a-btn--gigante" onClick={async () => {
              try { await onCheckout(items.map((item) => ({ id: item.id, cantidad: item.cantidad }))) }
              catch (error) { onAviso(error instanceof Error ? error.message : 'No se pudo iniciar el pago') }
            }}>Enviar pedido a Don Sordo</button>
          </>
        )}
      </Hoja>
    </>
  )
}
