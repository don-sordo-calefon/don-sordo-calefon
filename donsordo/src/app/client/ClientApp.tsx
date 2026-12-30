import { usePrefs } from '../preferences'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useApp } from '../AppProvider'
import type { ClientProfile } from '../AppProvider'
import { DescargaVideo, Reproductor, VencimientoVideo } from '../media'
import { finishGlobalLoading, startGlobalLoading } from '../global-loading'
import { clp, hace, type Solicitud } from '../types'
import avatar from '../../assets/don-sordo-logo-original.png'
import { AppBar, BottomNav, ChipEstado, Grabador, Hoja, useAviso, Vacio, Volver } from '../ui'
import {
  IcBandeja,
  IcCamara,
  IcCarrito,
  IcCheck,
  IcFlecha,
  IcInicio,
  IcMas,
  IcPlay,
  IcTienda,
} from '../icons'

type Tab = 'inicio' | 'solicitudes' | 'tienda' | 'pagos'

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
        if (pago.estado === 'authorized') {
          setPagoRetorno('confirmado')
          limpiarParametro()
          await recargar().catch(() => {})
          return
        }
        if (['failed', 'cancelled', 'refunded'].includes(pago.estado)) {
          setPagoRetorno('pendiente')
          limpiarParametro()
          return
        }
      } catch { /* La orden aún puede estar esperando el webhook de Mercado Pago. */ }
      if (intentos >= 30) {
        if (activo) setPagoRetorno('pendiente')
        limpiarParametro()
        return
      }
      temporizador = window.setTimeout(() => void consultar(), 2000)
    }
    void consultar()
    return () => { activo = false; if (temporizador !== undefined) window.clearTimeout(temporizador) }
  }, [consultarPago, recargar])

  const abrirDetalle = (id: string) => {
    setDetalle(id)
    setTab('solicitudes')
  }

  const enviar = async (blob: Blob, mime: string, seg: number) => {
    const s = await crearSolicitud(blob, mime, seg)
    setGrabando(false)
    aviso.mostrar('Video enviado a Don Sordo')
    abrirDetalle(s.id)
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
    <BottomNav
      activo={tab}
      onIr={(id) => {
        setDetalle(null)
        setTab(id as Tab)
      }}
      items={[
        { id: 'inicio', etiqueta: 'Inicio', icono: <IcInicio size={24} /> },
        {
          id: 'solicitudes',
          etiqueta: 'Solicitudes',
          icono: <IcCamara size={24} />,
          badge: solicitudes.filter((s) => s.estado === 'respondida').length,
        },
        { id: 'tienda', etiqueta: 'Tienda', icono: <IcTienda size={24} /> },
        { id: 'pagos', etiqueta: 'Mis pagos', icono: <span aria-hidden="true">$</span> },
      ]}
    />
  )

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
        />
      ) : null}

      {tab === 'solicitudes' ? (
        detalle ? (
          <Detalle
            solicitud={solicitudes.find((s) => s.id === detalle)}
            onVolver={() => setDetalle(null)}
            onGrabar={() => setGrabando(true)}
            onDecidir={decidirSolicitud}
            onPagar={pagarReparacion}
          />
        ) : (
          <Lista
            solicitudes={solicitudes}
            onGrabar={() => setGrabando(true)}
            onVer={abrirDetalle}
          />
        )
      ) : null}

      {tab === 'tienda' ? <Tienda productos={productos} recibos={recibos} onAviso={aviso.mostrar} onCheckout={pagarTienda} /> : null}
      {tab === 'pagos' ? <PagosCliente recibos={recibos} /> : null}

      {pagoRetorno ? <div className={`a-resultado ${pagoRetorno === 'confirmado' ? 'a-resultado--ok' : pagoRetorno === 'pendiente' ? 'a-resultado--no' : ''}`} role="status" aria-live="polite">
        <b>{pagoRetorno === 'confirmado' ? 'Pago Exitoso' : pagoRetorno === 'verificando' ? 'Verificando pago…' : 'Pago aún no confirmado'}</b>
        {pagoRetorno === 'pendiente' ? <span>El backend todavía no registra la aprobación de Mercado Pago. Revisa el estado en unos momentos.</span> : null}
      </div> : null}

      {nav}
      {grabando ? (
        <Grabador titulo="Graba el problema de tu calefón" duracionMinima={60} onCerrar={() => setGrabando(false)} onUsar={enviar} />
      ) : null}
      {editarPerfil ? <Hoja abierta onCerrar={() => setEditarPerfil(false)} titulo="Mi perfil"><PerfilCliente inicial={perfil} compacta guardar={async (value) => { await guardarPerfil(value); setEditarPerfil(false); aviso.mostrar('Perfil actualizado') }} /></Hoja> : null}
      {aviso.nodo}
    </div>
  )
}

/* ---------------- Inicio ---------------- */

function Inicio({
  solicitudes,
  onGrabar,
  onVer,
  onIr,
  onRol,
  onSalir,
  onPerfil,
  nombre,
  esAdmin,
}: {
  solicitudes: Solicitud[]
  onGrabar: () => void
  onVer: (id: string) => void
  onIr: (t: Tab) => void
  onRol: () => void
  onSalir: () => void
  onPerfil: () => void
  nombre: string
  esAdmin: boolean
}) {
  const ultima = solicitudes[0]
  const pendientes = solicitudes.filter((s) => s.estado === 'respondida').length

  return (
    <>
      <AppBar
        sub={`Hola, ${nombre.split(' ')[0]}`}
        titulo="¿Qué le pasa a tu calefón?"
        avatar={avatar}
        accion={<div className="a-head-actions">
          {esAdmin ? <button type="button" className="a-rol-btn" onClick={onRol} aria-label="Abrir panel técnico">🔧 Técnico</button> : null}
          <button type="button" className="a-rol-btn" onClick={onPerfil}>Mi perfil</button>
          <button type="button" className="a-rol-btn" onClick={onSalir}>Salir</button>
        </div>}
      />
      <main className="a-main">
        <section className="a-hero">
          <span className="a-hero__sello">100% visual</span>
          <div className="a-hero__fila">
            <h2 className="a-hero__titulo">
              Graba el problema <em>de tu calefón</em>
            </h2>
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
            <span className="a-cta__ico">
              <IcCamara size={30} />
            </span>
            <span className="a-cta__txt">
              <b>GRABAR PROBLEMA</b>
              <small>Video de mínimo 1 minuto</small>
            </span>
            <IcFlecha size={26} />
          </button>
        </section>

        {ultima ? (
          <button type="button" className="a-ultima" onClick={() => onVer(ultima.id)}>
            <span className="a-ultima__ico">
              {ultima.estado === 'respondida' ? <IcPlay size={22} /> : <IcCamara size={22} />}
            </span>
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
            <span className="a-acceso__ico">
              <IcBandeja size={26} />
              {pendientes > 0 ? <i className="a-acceso__punto">{pendientes}</i> : null}
            </span>
            <b>Mis solicitudes</b>
            <small>{solicitudes.length} en total</small>
          </button>
          <button type="button" className="a-acceso" onClick={() => onIr('tienda')}>
            <span className="a-acceso__ico a-acceso__ico--naranja">
              <IcTienda size={26} />
            </span>
            <b>Tienda de repuestos</b>
            <small>Envío a todo Chile</small>
          </button>
        </div>

      </main>
    </>
  )
}

/* ---------------- Lista de solicitudes ---------------- */

function Lista({
  solicitudes,
  onGrabar,
  onVer,
}: {
  solicitudes: Solicitud[]
  onGrabar: () => void
  onVer: (id: string) => void
}) {
  return (
    <>
      <AppBar sub="Historial" titulo="Mis solicitudes" />
      <main className="a-main">
        {solicitudes.length === 0 ? (
          <>
            <Vacio titulo="Aún no grabas tu problema" texto="Graba un video corto mostrando el calefón y Don Sordo lo revisa." />
            <button type="button" className="a-btn a-btn--naranja a-btn--gigante" onClick={onGrabar}>
              <IcCamara size={24} /> GRABAR PROBLEMA
            </button>
          </>
        ) : (
          <div className="a-lista">
            {solicitudes.map((s) => (
              <button key={s.id} type="button" className="a-sol" onClick={() => onVer(s.id)}>
                <span className="a-sol__miniatura">
                  <IcPlay size={20} />
                </span>
                <span className="a-sol__cuerpo">
                  <span className="a-sol__top">
                    <b>Solicitud #{s.id.slice(-4).toUpperCase()}</b>
                    <ChipEstado estado={s.estado} />
                  </span>
                  <small>
                    {hace(s.creadaEn)}
                    {s.precio ? ` · ${clp(s.precio)}` : ' · esperando respuesta'}
                  </small>
                </span>
                <IcFlecha size={20} />
              </button>
            ))}
            <button type="button" className="a-btn a-btn--naranja" onClick={onGrabar}>
              <IcCamara size={22} /> Grabar otro problema
            </button>
          </div>
        )}
      </main>
    </>
  )
}

/* ---------------- Detalle ---------------- */

function Detalle({
  solicitud,
  onVolver,
  onGrabar,
  onDecidir,
  onPagar,
}: {
  solicitud?: Solicitud
  onVolver: () => void
  onGrabar: () => void
  onDecidir: (id: string, estado: 'aceptada' | 'rechazada') => void
  onPagar: (id: string) => void
}) {
  const [efectivo, setEfectivo] = useState(false)

  useEffect(() => {
    if (!solicitud) return
    try {
      setEfectivo(localStorage.getItem(`cash_${solicitud.id}`) === '1')
    } catch {}
  }, [solicitud?.id])

  if (!solicitud) {
    return (
      <main className="a-main">
        <Volver onIr={onVolver} />
        <Vacio titulo="Solicitud no encontrada" texto="Vuelve al historial para ver tus videos." />
      </main>
    )
  }

  const pagarEfectivo = () => {
    try { localStorage.setItem(`cash_${solicitud.id}`, '1') } catch {}
    setEfectivo(true)
  }
  const cambiarAMercadoPago = () => {
    try { localStorage.removeItem(`cash_${solicitud.id}`) } catch {}
    setEfectivo(false)
  }

  return (
    <>
      <AppBar sub={`Solicitud #${solicitud.id.slice(-4).toUpperCase()}`} titulo="Tu reparación" />
      <main className="a-main">
        <Volver onIr={onVolver} />

        <section className="a-bloque">
          <h2 className="a-bloque__titulo">
            <span>1</span> Tu video
          </h2>
          <Reproductor videoId={solicitud.videoCliente} />
          <VencimientoVideo venceEn={solicitud.videoVenceEn} />
          <DescargaVideo videoId={solicitud.videoCliente} />
          <p className="a-bloque__pie">
            Enviado {hace(solicitud.creadaEn)} · <ChipEstado estado={solicitud.estado} />
          </p>
        </section>

        {solicitud.estado === 'enviada' ? (
          <section className="a-espera">
            <div className="a-espera__puntos">
              <i />
              <i />
              <i />
            </div>
            <b>Don Sordo está revisando tu video</b>
            <p>Te avisaremos aquí mismo cuando mande su diagnóstico en señas.</p>
          </section>
        ) : null}

        {solicitud.videoTecnico ? (
          <section className="a-bloque">
            <h2 className="a-bloque__titulo">
              <span>2</span> Respuesta de Don Sordo
            </h2>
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
            {['respondida', 'aceptada'].includes(solicitud.estado) ? <section className="a-bloque a-payment-split" aria-label="Desglose referencial del presupuesto">
              <h2 className="a-bloque__titulo"><span>$</span> Desglose referencial</h2>
              <div className="a-admin-linea"><span>Total bruto del presupuesto</span><strong>{clp(solicitud.precio)}</strong></div>
              <div className="a-admin-linea"><span>Comisión desarrollador · 10% configurable</span><strong>− {clp(Math.round(solicitud.precio * 0.1))}</strong></div>
              <div className="a-admin-linea"><span>Reserva de impuestos / permisos</span><strong>No calculada</strong></div>
              <div className="a-admin-linea"><span>Resto para dueño / técnico, antes de reserva</span><strong>{clp(solicitud.precio - Math.round(solicitud.precio * 0.1))}</strong></div>
              <p className="a-bloque__pie">Estimación informativa basada en el 10% solicitado. No representa ni garantiza cómo Mercado Pago liquida o distribuye fondos; la reserva requiere configuración contable.</p>
            </section> : null}

            {solicitud.estado === 'respondida' ? (
              <div className="a-decision">
                <button
                  type="button"
                  className="a-decision__btn a-decision__btn--si"
                  onClick={() => onDecidir(solicitud.id, 'aceptada')}
                >
                  <IcCheck size={30} /> ACEPTAR
                </button>
                <button
                  type="button"
                  className="a-decision__btn a-decision__btn--no"
                  onClick={() => onDecidir(solicitud.id, 'rechazada')}
                >
                  <IcCerrarSimple /> RECHAZAR
                </button>
              </div>
            ) : null}

            {solicitud.estado === 'aceptada' ? (
              <div className="a-resultado a-resultado--ok">
                <IcCheck size={34} />
                <b>Presupuesto aceptado</b>
                {efectivo ? (
                  <>
                    <span>Pagas en efectivo al técnico</span>
                    <p style={{ fontSize: 12, opacity: 0.75, textAlign: 'center', margin: '4px 8px 10px' }}>
                      Don Sordo coordinará la visita. Recibirás el pago en efectivo al llegar.
                    </p>
                    <button
                      type="button"
                      className="a-btn a-btn--fantasma"
                      onClick={cambiarAMercadoPago}
                    >
                      Cambiar a Mercado Pago
                    </button>
                  </>
                ) : (
                  <>
                    <span>Elige cómo pagar</span>
                    <button
                      type="button"
                      className="a-btn a-btn--naranja a-btn--gigante"
                      onClick={pagarEfectivo}
                    >
                      PAGAR EN EFECTIVO AL TÉCNICO
                    </button>
                    <button
                      type="button"
                      className="a-btn a-btn--fantasma a-btn--gigante"
                      onClick={() => onPagar(solicitud.id)}
                    >
                      PAGAR CON MERCADO PAGO
                    </button>
                  </>
                )}
              </div>
            ) : null}

            {solicitud.estado === 'pagada' ? (
              <div className="a-resultado a-resultado--ok">
                <IcCheck size={34} />
                <b>Pago confirmado</b>
                <span>Don Sordo coordinará la visita contigo.</span>
              </div>
            ) : null}

            {solicitud.estado === 'rechazada' ? (
              <div className="a-resultado a-resultado--no">
                <IcCerrarSimple />
                <b>Presupuesto rechazado</b>
                <span>Puedes grabar un video nuevo cuando quieras.</span>
                <button type="button" className="a-btn a-btn--fantasma" onClick={onGrabar}>
                  <IcCamara size={20} /> Grabar otro video
                </button>
              </div>
            ) : null}
          </section>
        ) : null}
      </main>
    </>
  )
}

function IcCerrarSimple() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  )
}

function PerfilCliente({
  inicial,
  guardar,
  compacta = false,
}: {
  inicial: ClientProfile | null
  guardar: (value: ClientProfile) => Promise<void>
  compacta?: boolean
}) {
  const { prefs, update } = usePrefs()
  const [rut, setRut] = useState(inicial?.rut || '')
  const [nombres, setNombres] = useState(inicial?.nombres || '')
  const [domicilio, setDomicilio] = useState(inicial?.domicilio || '')
  const [banos, setBanos] = useState(inicial?.banos === '' || inicial?.banos === undefined ? '' : String(inicial.banos))
  const [llaves, setLlaves] = useState(inicial?.llavesAguaCaliente === '' || inicial?.llavesAguaCaliente === undefined ? '' : String(inicial.llavesAguaCaliente))
  const [ubicacion, setUbicacion] = useState<{ lat: number; lng: number } | null>(
    inicial?.latitude != null && inicial?.longitude != null
      ? { lat: inicial.latitude, lng: inicial.longitude }
      : null
  )
  const [ubicacionError, setUbicacionError] = useState('')
  const [buscandoUbicacion, setBuscandoUbicacion] = useState(false)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const usarUbicacion = () => {
    setUbicacionError('')
    if (!navigator.geolocation) {
      setUbicacionError('Tu navegador no soporta ubicación')
      return
    }
    setBuscandoUbicacion(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUbicacion({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setBuscandoUbicacion(false)
      },
      (err) => {
        setBuscandoUbicacion(false)
        if (err.code === 1) setUbicacionError('Permiso denegado. Activa la ubicación en el navegador.')
        else setUbicacionError('No se pudo obtener la ubicación. Intenta de nuevo.')
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    )
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setGuardando(true)
    setError('')
    try {
      await guardar({
        rut, nombres, domicilio,
        banos: Number(banos), llavesAguaCaliente: Number(llaves),
        latitude: ubicacion?.lat ?? null,
        longitude: ubicacion?.lng ?? null,
      })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar el perfil')
    } finally { setGuardando(false) }
  }
  return (
    <main className={`a-main ${compacta ? 'a-profile-main--compact' : ''}`}>
      {!compacta ? <AppBar sub="Datos del domicilio" titulo="Completa tu perfil" /> : null}
      <form className="a-profile-form" onSubmit={(event) => void submit(event)}>
        {!compacta ? <p>Estos datos ayudan al técnico a preparar la visita. Tu RUT y domicilio quedan protegidos en tu cuenta.</p> : null}
        <label className="a-form__campo"><span>RUT</span><input required autoComplete="off" inputMode="text" maxLength={12} value={rut} onChange={(event) => setRut(event.target.value)} placeholder="12.345.678-5" /></label>
        <label className="a-form__campo"><span>Nombres y apellidos</span><input required autoComplete="name" maxLength={191} value={nombres} onChange={(event) => setNombres(event.target.value)} /></label>
        <label className="a-form__campo"><span>Domicilio / dirección</span><textarea required autoComplete="street-address" maxLength={500} rows={3} value={domicilio} onChange={(event) => setDomicilio(event.target.value)} /></label>
        <div className="a-profile-form__fila">
          <label className="a-form__campo"><span>Baños</span><input required type="number" min="0" max="30" step="1" value={banos} onChange={(event) => setBanos(event.target.value)} /></label>
          <label className="a-form__campo"><span>Llaves de agua caliente</span><input required type="number" min="0" max="30" step="1" value={llaves} onChange={(event) => setLlaves(event.target.value)} /></label>
        </div>

        <div className="a-form__campo">
          <span>📍 Ubicación del calefón</span>
          {ubicacion ? (
            <>
              <p className="a-bloque__pie">✓ Ubicación guardada: {ubicacion.lat.toFixed(5)}, {ubicacion.lng.toFixed(5)}</p>
              <button type="button" className="a-btn a-btn--fantasma" onClick={usarUbicacion} disabled={buscandoUbicacion}>
                {buscandoUbicacion ? 'Buscando…' : 'Actualizar ubicación'}
              </button>
            </>
          ) : (
            <button type="button" className="a-btn a-btn--naranja" onClick={usarUbicacion} disabled={buscandoUbicacion}>
              {buscandoUbicacion ? 'Buscando…' : '📍 Usar mi ubicación actual'}
            </button>
          )}
          {ubicacionError ? <p className="a-auth__error" role="alert">{ubicacionError}</p> : null}
        </div>

        <div className="a-form__campo">
          <span>⚙ Accesibilidad</span>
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
          <button type="button" className="a-btn a-btn--naranja a-btn--gigante" onClick={() => update({})}>Aplicar accesibilidad</button>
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

function Tienda({
  productos,
  recibos,
  onAviso,
  onCheckout,
}: {
  productos: ReturnType<typeof useApp>['productos']
  recibos: ReturnType<typeof useApp>['recibos']
  onAviso: (t: string) => void
  onCheckout: (items: Array<{ id: string; cantidad: number }>) => Promise<void>
}) {
  const [carrito, setCarrito] = useState<Record<string, number>>({})
  const [abierto, setAbierto] = useState(false)

  const items = useMemo(
    () =>
      productos
        .filter((p) => carrito[p.id])
        .map((p) => ({ ...p, cantidad: carrito[p.id] })),
    [productos, carrito],
  )
  const unidades = items.reduce((a, i) => a + i.cantidad, 0)
  const total = items.reduce((a, i) => a + i.precio * i.cantidad, 0)

  const sumar = (id: string) => setCarrito((c) => {
    const producto = productos.find((p) => p.id === id)
    if (!producto || (c[id] ?? 0) >= producto.stock) return c
    return { ...c, [id]: (c[id] ?? 0) + 1 }
  })

  return (
    <>
      <AppBar
        sub="Repuestos originales"
        titulo="Tienda"
        accion={
          <button type="button" className="a-carrito-btn" onClick={() => setAbierto(true)} aria-label="Ver carrito">
            <IcCarrito size={24} />
            {unidades > 0 ? <i>{unidades}</i> : null}
          </button>
        }
      />
      <main className="a-main a-main--tienda">
        {productos.length === 0 ? (
          <Vacio titulo="Tienda vacía" texto="Don Sordo todavía no publica repuestos." />
        ) : (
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
                    <button type="button" className="a-mas" disabled={p.stock <= 0 || (carrito[p.id] || 0) >= p.stock} onClick={() => sumar(p.id)} aria-label={`Agregar ${p.nombre}`}>
                      <IcMas size={22} />
                    </button>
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
          <span className="a-barra-carro__txt">
            <small>Total</small>
            <b>{clp(total)}</b>
          </span>
          <span className="a-barra-carro__cta">Ver carrito</span>
        </button>
      ) : null}

      <Hoja abierta={abierto} onCerrar={() => setAbierto(false)} titulo="Tu carrito">
        {items.length === 0 ? (
          <p className="a-hoja__vacio">Todavía no agregas repuestos.</p>
        ) : (
          <>
            <ul className="a-carro-lista">
              {items.map((i) => (
                <li key={i.id}>
                  <img src={i.foto} alt="" />
                  <span>
                    <b>{i.nombre}</b>
                    <small>
                      {i.cantidad} × {clp(i.precio)}
                    </small>
                  </span>
                  <strong>{clp(i.cantidad * i.precio)}</strong>
                </li>
              ))}
            </ul>
            <div className="a-carro-total">
              <span>Total</span>
              <strong>{clp(total)}</strong>
            </div>
            <section className="a-payment-split" aria-label="Desglose referencial del pedido">
              <div className="a-admin-linea"><span>Comisión desarrollador · 10% configurable</span><strong>{clp(Math.round(total * 0.1))}</strong></div>
              <div className="a-admin-linea"><span>Resto estimado para dueño / técnico</span><strong>{clp(total - Math.round(total * 0.1))}</strong></div>
              <p className="a-bloque__pie">Desglose informativo, no es una confirmación de la liquidación de Mercado Pago. Reserva de impuestos / permisos no calculada.</p>
            </section>
            <button
              type="button"
              className="a-btn a-btn--naranja a-btn--gigante"
              onClick={async () => {
                try { await onCheckout(items.map((item) => ({ id: item.id, cantidad: item.cantidad }))) }
                catch (error) { onAviso(error instanceof Error ? error.message : 'No se pudo iniciar el pago') }
              }}
            >
              Enviar pedido a Don Sordo
            </button>
          </>
        )}
      </Hoja>
      {recibos.length ? <section className="a-main a-bloque a-receipts"><h2 className="a-bloque__titulo"><span>$</span> Comprobantes PDF</h2><p className="a-bloque__pie">Comprobante simplificado de pago. No es boleta tributaria SII.</p>{recibos.map((r) => <a className="a-receipt-link" key={r.id} href={`/api/receipts/${encodeURIComponent(r.id)}.pdf`}><span>{r.codigo} · {clp(r.monto)}</span><b>Descargar PDF</b></a>)}</section> : null}
    </>
  )
}
