import { useEffect, useState, useRef, type FormEvent } from 'react'
import { useApp } from '../AppProvider'
import type { AdminFinance, AdminLog, AdminMedia, AdminPayment, AppUser, Informe, Tarifas, TechEarnings, TeamMember } from '../AppProvider'
import { DescargaVideo, Reproductor, VencimientoVideo } from '../media'
import { clp, hace, type Solicitud } from '../types'
import avatar from '../../assets/don-sordo-logo-original.png'
import { authenticatedFetch } from '../supabase'
import { finishGlobalLoading, startGlobalLoading } from '../global-loading'
import { usePrefs } from '../preferences'
import { MapView } from '../MapView'
import { DevPanel } from './DevPanel'
import {
  AppBar,
  BottomNav,
  ChipEstado,
  Grabador,
  Hoja,
  TecladoPrecio,
  useAviso,
  Vacio,
  Volver,
} from '../ui'
import {
  IcAjustes,
  IcBandeja,
  IcBasura,
  IcCamara,
  IcCheck,
  IcFlecha,
  IcFoto,
  IcPlay,
  IcTienda,
} from '../icons'

const N = (v: unknown) => {
  const x = Number(v)
  return Number.isFinite(x) ? x : 0
}

type Tab = 'bandeja' | 'tienda' | 'tarifas' | 'informes' | 'usuarios' | 'videos' | 'pagos' | 'logs' | 'finanzas' | 'perfil'

export function TechApp({ onSalir }: { onSalir: () => void }) {
  const { solicitudes, responder, tarifas, actualizarTarifas, informe, listarMediosAdmin, listarPagosAdmin, listarLogsAdmin, listarFinanzas, listarGananciasTecnico, user } = useApp()
  const esAdmin = user.role === 'admin'
  const [tab, setTabState] = useState<Tab>('bandeja')
  const setTab = (next: Tab) => {
    if (next !== tab) {
      const loadingId = startGlobalLoading('Cargando...')
      setTabState(next)
      window.setTimeout(() => finishGlobalLoading(loadingId), 250)
    } else setTabState(next)
  }
  const [detalle, setDetalle] = useState<string | null>(null)
  const [grabando, setGrabando] = useState(false)
  const [respuesta, setRespuesta] = useState<{ blob: Blob; mime: string; seg: number } | null>(null)
  const [precio, setPrecio] = useState(0)
  const [ajustesAbiertos, setAjustesAbiertos] = useState(false)
  const aviso = useAviso()

  const nuevas = solicitudes.filter((s) => s.estado === 'enviada').length
  // Desarrollador: ve panel dedicado, NO videos
  if (esAdmin) {
    return <DevPanel onSalir={onSalir} />
  }

  const enviarCotizacion = async () => {
    if (!detalle || !respuesta || precio <= 0) return
    await responder(detalle, respuesta.blob, respuesta.mime, respuesta.seg, precio)
    setRespuesta(null)
    setPrecio(0)
    setDetalle(null)
    setTab('bandeja')
    aviso.mostrar('Cotización enviada a ' + (solicitudes.find((s) => s.id === detalle)?.clienteNombre ?? 'cliente'))
  }

  return (
    <div className="a-app">
      {tab === 'bandeja' ? (
        detalle ? (
          <DetalleTecnico
            solicitud={solicitudes.find((s) => s.id === detalle)}
            onVolver={() => setDetalle(null)}
            onResponder={() => setGrabando(true)}
          />
        ) : (
          <Bandeja solicitudes={solicitudes} onVer={setDetalle} onSalir={onSalir} onAjustes={() => setAjustesAbiertos(true)} />
        )
      ) : tab === 'tienda' ? (
        <TiendaTecnico onAjustes={() => setAjustesAbiertos(true)} />
      ) : tab === 'tarifas' ? (
        <TarifasAdmin tarifas={tarifas} guardar={actualizarTarifas} />
      ) : tab === 'informes' ? (
        <InformesAdmin cargar={informe} />
      ) : tab === 'usuarios' ? (
        <UsuariosAdmin />
      ) : tab === 'videos' ? (
        <VideosAdmin cargar={listarMediosAdmin} />
      ) : tab === 'logs' ? (
        <LogsAdmin cargar={listarLogsAdmin} />
      ) : tab === 'finanzas' ? (
        esAdmin
          ? <FinanzasAdmin cargar={listarFinanzas} />
          : <GananciasTecnico cargar={listarGananciasTecnico} onAjustes={() => setAjustesAbiertos(true)} />
      ) : tab === 'perfil' ? (
        <PerfilTecnico user={user} onVolver={() => setTab('bandeja')} onSalir={onSalir} />
      ) : (
        <PagosAdmin cargar={listarPagosAdmin} />
      )}

      <BottomNav
        activo={tab}
        onIr={(id) => {
          setDetalle(null)
          setTab(id as Tab)
        }}
        items={[
          { id: 'bandeja', etiqueta: 'VIDEOS', icono: <IcBandeja size={28} />, badge: nuevas },
          { id: 'tienda', etiqueta: 'TIENDA', icono: <IcTienda size={28} /> },
          { id: 'finanzas', etiqueta: 'MIS GANANCIAS', icono: <span aria-hidden="true">$</span> },
        ]}
      />

      <Hoja abierta={ajustesAbiertos} onCerrar={() => setAjustesAbiertos(false)} titulo="Configuración">
        <div className="a-settings-menu">
          <button type="button" onClick={() => { setTab('tarifas'); setAjustesAbiertos(false) }}><IcAjustes size={26} /><span>TARIFAS</span><b>›</b></button>
          <button type="button" onClick={() => { setTab('informes'); setAjustesAbiertos(false) }}><span className="a-settings-menu__symbol">▤</span><span>INFORMES</span><b>›</b></button>
          {esAdmin ? <>
            <button type="button" onClick={() => { setTab('finanzas'); setAjustesAbiertos(false) }}><span className="a-settings-menu__symbol">$</span><span>FINANZAS · CSV</span><b>›</b></button>
            <button type="button" onClick={() => { setTab('logs'); setAjustesAbiertos(false) }}><span className="a-settings-menu__symbol">!</span><span>REGISTRO DE ERRORES</span><b>›</b></button>
          </> : null}
          <button type="button" onClick={() => { setTab('perfil'); setAjustesAbiertos(false) }}><span className="a-settings-menu__symbol">●</span><span>PERFIL</span><b>›</b></button>
        </div>
      </Hoja>

      {grabando ? (
        <Grabador
          titulo="Graba tu diagnóstico en señas"
          onCerrar={() => setGrabando(false)}
          onUsar={(blob, mime, seg) => {
            setGrabando(false)
            setRespuesta({ blob, mime, seg })
            setPrecio(tarifas.reparacion)
          }}
        />
      ) : null}

      {respuesta && detalle ? (
        <Cotizador
          precio={precio}
          domicilio={tarifas.domicilio}
          onPrecio={setPrecio}
          onCancelar={() => {
            setRespuesta(null)
            setPrecio(0)
          }}
          onEnviar={enviarCotizacion}
        />
      ) : null}

      {aviso.nodo}
    </div>
  )
}

/* ---------------- Bandeja ---------------- */

function GananciasTecnico({ cargar, onAjustes }: { cargar: () => Promise<TechEarnings>; onAjustes: () => void }) {
  const [datos, setDatos] = useState<TechEarnings | null>(null)
  useEffect(() => { void cargar().then(setDatos).catch(() => setDatos(null)) }, [cargar])
  return <>
    <AppBar sub="Resumen" titulo="Mis ganancias" avatar={avatar} accion={<button type="button" className="a-rol-btn a-rol-btn--gear" onClick={onAjustes} aria-label="Abrir configuración" title="Configuración"><IcAjustes size={25} /></button>} />
    <main className="a-main">
      {datos ? <section className="a-bloque a-earnings">
        <div className="a-admin-linea"><span>Total cobrado</span><strong>{clp(N(datos.bruto))}</strong></div>
        <div className="a-admin-linea"><span>Comisión desarrollador · 10% configurable</span><strong>− {clp(N(datos.comision))}</strong></div>
        <div className="a-admin-linea"><span>Reserva impuestos / permisos</span><strong>{datos.reserva !== undefined ? `− ${clp(N(datos.reserva))}` : 'No informada'}</strong></div>
        <div className="a-earnings__neto"><span>Mi ganancia neta</span><strong>{clp(N(datos.neto))}</strong></div>
        {datos.reserva === undefined ? <p className="a-bloque__pie">La reserva no viene informada por el backend; el neto mostrado corresponde al cálculo recibido.</p> : null}
      </section> : <Vacio titulo="Ganancias no disponibles" texto="No se pudo cargar el resumen." icono={<span aria-hidden="true">$</span>} />}
    </main>
  </>
}

function PerfilTecnico({ user, onVolver, onSalir }: { user: AppUser; onVolver: () => void; onSalir: () => void }) {
  const etiquetaRol = user.role === 'admin' ? 'DESARROLLADOR' : 'TÉCNICO'
  const { prefs, update } = usePrefs()
  return <>
    <AppBar sub="Configuración" titulo="Mi perfil" avatar={avatar} />
    <main className="a-main">
      <Volver onIr={onVolver} />
      <section className="a-bloque a-tech-profile">
        <img src={avatar} alt="" />
        <h2>{user.name || etiquetaRol}</h2>
        <p>{user.email}</p>
        <span>{etiquetaRol}</span>
      </section>
      <section className="a-bloque">
        <h2 className="a-bloque__titulo"><span>⚙</span> Accesibilidad</h2>
        <label className="a-form__campo">
          <span>Tamaño de letra</span>
          <select value={prefs.fontSize} onChange={(e) => update({ fontSize: e.target.value as any })}>
            <option value="normal">Normal</option>
            <option value="grande">Grande</option>
            <option value="muy-grande">Muy grande</option>
          </select>
        </label>
        <label className="a-form__campo">
          <span>Modo daltónico</span>
          <select value={prefs.colorMode} onChange={(e) => update({ colorMode: e.target.value as any })}>
            <option value="normal">Normal</option>
            <option value="daltonico">Daltónico</option>
          </select>
        </label>
        <button
          type="button"
          className="a-btn a-btn--naranja a-btn--gigante"
          onClick={() => update({})}
        >
          Aplicar accesibilidad
        </button>
        <p className="a-bloque__pie">Se guarda en este dispositivo.</p>
      </section>
      <button type="button" className="a-btn a-btn--fantasma a-profile-logout" onClick={onSalir}>Cerrar sesión</button>
    </main>
  </>
}

function Bandeja({
  solicitudes,
  onVer,
  onSalir,
  onAjustes,
}: {
  solicitudes: Solicitud[]
  onVer: (id: string) => void
  onSalir: () => void
  onAjustes: () => void
}) {
  const nuevas = solicitudes.filter((s) => s.estado === 'enviada').length
  const respondidas = solicitudes.filter((s) => s.estado === 'respondida').length
  const cerradas = solicitudes.filter((s) => s.estado === 'aceptada').length
  return (
    <>
      <AppBar
        sub="Panel de Don Sordo"
        titulo="Bandeja"
        avatar={avatar}
        accion={<div className="a-head-actions">
          <button type="button" className="a-rol-btn a-rol-btn--gear" onClick={onAjustes} aria-label="Abrir configuración" title="Configuración"><IcAjustes size={25} /></button>
          <button type="button" className="a-rol-btn" onClick={onSalir}>Salir</button>
        </div>}
      />
      <main className="a-main">
        <div className="a-stats">
          <div className="a-stat a-stat--naranja">
            <strong>{nuevas}</strong>
            <span>Nuevas</span>
          </div>
          <div className="a-stat">
            <strong>{respondidas}</strong>
            <span>Cotizadas</span>
          </div>
          <div className="a-stat a-stat--verde">
            <strong>{cerradas}</strong>
            <span>Aceptadas</span>
          </div>
        </div>

        {solicitudes.length === 0 ? (
          <Vacio
            titulo="No hay videos nuevos"
            texto="Cuando un cliente grabe su problema, el video aparecerá aquí al instante."
            icono={<IcBandeja size={44} />}
          />
        ) : (
          <div className="a-lista">
            <h2 className="a-lista__titulo">
              Solicitudes <span>{solicitudes.length}</span>
            </h2>
            {solicitudes.map((s) => {
              const color = (s.estado === 'pagada' || s.estado === 'aceptada') ? '#18a150'
                : (s.estado === 'respondida') ? '#f5a623'
                : '#e74c3c'
              return (
                <button
                  key={s.id}
                  type="button"
                  className={`a-sol ${s.estado === 'enviada' ? 'is-nueva' : ''}`}
                  style={{ borderLeft: `8px solid ${color}` }}
                  onClick={() => onVer(s.id)}
                >
                  <span className="a-sol__miniatura a-sol__miniatura--naranja">
                    <IcPlay size={20} />
                  </span>
                  <span className="a-sol__cuerpo">
                    <span className="a-sol__top">
                      <b>
                        {s.clienteNombre} · #{s.id.slice(-4).toUpperCase()}
                      </b>
                      <ChipEstado estado={s.estado} />
                    </span>
                    <small>
                      {hace(s.creadaEn)}
                      {s.precio ? ` · ${clp(s.precio)}` : ' · sin cotizar'}
                    </small>
                  </span>
                  <IcFlecha size={20} />
                </button>
              )
            })}
          </div>
        )}
      </main>
    </>
  )
}

/* ---------------- Detalle del técnico ---------------- */

function DetalleTecnico({
  solicitud,
  onVolver,
  onResponder,
}: {
  solicitud?: Solicitud
  onVolver: () => void
  onResponder: () => void
}) {
  if (!solicitud) {
    return (
      <main className="a-main">
        <Volver onIr={onVolver} />
        <Vacio titulo="Solicitud no encontrada" texto="Vuelve a la bandeja." />
      </main>
    )
  }

  const statusMap: 'red' | 'green' = (solicitud.estado === 'pagada' || solicitud.estado === 'aceptada') ? 'green' : 'red'
  const lat = (solicitud as any).latCliente as number | null | undefined
  const lng = (solicitud as any).lngCliente as number | null | undefined

  return (
    <>
      <AppBar sub={`${solicitud.clienteNombre} · ${hace(solicitud.creadaEn)}`} titulo={`Solicitud #${solicitud.id.slice(-4).toUpperCase()}`} />
      <main className="a-main">
        <Volver onIr={onVolver} />
        <Reproductor videoId={solicitud.videoCliente} className="a-video--grande" />
        <VencimientoVideo venceEn={solicitud.videoVenceEn} />
        <DescargaVideo videoId={solicitud.videoCliente} />

        {lat != null && lng != null ? (
          <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>📍</span> Ubicación del cliente</h2>
            {statusMap === 'green' ? (
              <p className="a-bloque__pie" style={{ marginBottom: 8 }}>🟢 Ya aceptada / pagada</p>
            ) : (
              <p className="a-bloque__pie" style={{ marginBottom: 8 }}>🔴 Pendiente de reparación</p>
            )}
            <MapView lat={lat} lng={lng} status={statusMap} />
          </section>
        ) : (
          <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>📍</span> Ubicación del cliente</h2>
            <p className="a-bloque__pie">El cliente aún no ha guardado su ubicación.</p>
          </section>
        )}

        <section className="a-bloque">
          <h2 className="a-bloque__titulo"><span>⌂</span> Datos para la visita</h2>
          <div className="a-admin-linea"><span>RUT</span><strong>{solicitud.rutCliente || 'No informado'}</strong></div>
          <div className="a-admin-linea"><span>Domicilio</span><strong>{solicitud.domicilioCliente || 'No informado'}</strong></div>
          <div className="a-admin-linea"><span>Baños</span><strong>{solicitud.banos ?? '—'}</strong></div>
          <div className="a-admin-linea"><span>Llaves agua caliente</span><strong>{solicitud.llavesAguaCaliente ?? '—'}</strong></div>
        </section>

        {!solicitud.videoTecnico ? (
          <button type="button" className="a-cta a-cta--simple" onClick={onResponder}>
            <span className="a-cta__ico">
              <IcCamara size={30} />
            </span>
            <span className="a-cta__txt">
              <b>RESPONDER CON VIDEO</b>
              <small>Graba tu diagnóstico en señas</small>
            </span>
            <IcFlecha size={26} />
          </button>
        ) : (
          <>
            <section className="a-bloque">
              <h2 className="a-bloque__titulo">
                <span>2</span> Tu respuesta
              </h2>
              <Reproductor videoId={solicitud.videoTecnico} />
              <VencimientoVideo venceEn={solicitud.respuestaVenceEn} />
              <DescargaVideo videoId={solicitud.videoTecnico} />
            </section>
            {solicitud.precio ? (
              <div className="a-mini-precio">
                <span>Presupuesto enviado</span>
                <strong>{clp(N(solicitud.precio))}</strong>
                <ChipEstado estado={solicitud.estado} />
              </div>
            ) : null}
          </>
        )}
      </main>
    </>
  )
}

/* ---------------- Cotizador ---------------- */

function Cotizador({
  precio,
  domicilio,
  onPrecio,
  onCancelar,
  onEnviar,
}: {
  precio: number
  domicilio: number
  onPrecio: (n: number) => void
  onCancelar: () => void
  onEnviar: () => void | Promise<void>
}) {
  const [enviando, setEnviando] = useState(false)
  const [errorEnvio, setErrorEnvio] = useState('')
  const enviar = async () => {
    if (enviando) return
    setEnviando(true)
    setErrorEnvio('')
    try { await onEnviar() }
    catch (error) { setErrorEnvio(error instanceof Error ? error.message : 'No se pudo enviar. Toca "Intentar de nuevo".') }
    finally { setEnviando(false) }
  }

  return (
    <div className="a-cotizador" role="dialog" aria-modal="true" aria-label="Poner el precio">
      <header className="a-cotizador__cab">
        <span className="a-cotizador__sello">
          <IcCheck size={18} /> Video grabado
        </span>
        <button type="button" className="a-cerrar" onClick={onCancelar} aria-label="Cancelar">
          ✕
        </button>
      </header>
      <h2 className="a-cotizador__titulo">Valor de reparación</h2>
      <TecladoPrecio valor={precio} onCambiar={onPrecio} />
      <p className="a-cotizador__total">Domicilio {clp(N(domicilio))} · Total {clp(N(domicilio) + N(precio))}</p>
      {errorEnvio ? <p className="a-auth__error" role="alert">{errorEnvio}</p> : null}
      <button type="button" className="a-btn a-btn--naranja a-btn--gigante" disabled={precio <= 0 || enviando} onClick={() => void enviar()}>
        {enviando ? 'Subiendo...' : errorEnvio ? 'Intentar de nuevo' : 'Enviar cotización'}
      </button>
    </div>
  )
}

/* ---------------- Tienda del técnico ---------------- */

function TiendaTecnico({ onAjustes }: { onAjustes: () => void }) {
  const { productos, agregarProducto, actualizarProducto, quitarProducto } = useApp()
  const [abierto, setAbierto] = useState(false)
  const [nombre, setNombre] = useState('')
  const [marca, setMarca] = useState('')
  const [precio, setPrecio] = useState(0)
  const [stock, setStock] = useState(0)
  const [productoEditado, setProductoEditado] = useState<(typeof productos)[number] | null>(null)
  const [foto, setFoto] = useState('')
  const [publicando, setPublicando] = useState(false)
  const [errorPublicar, setErrorPublicar] = useState('')
  const inputRef = useRef<HTMLInputElement | null>(null)
  const aviso = useAviso()

  const listo = nombre.trim().length > 1 && marca.trim().length > 1 && precio > 0 && stock >= 0 && Boolean(foto)

  const elegirFoto = (file: File) => {
    const lector = new FileReader()
    lector.onload = () => setFoto(String(lector.result))
    lector.readAsDataURL(file)
  }

  const publicar = async () => {
    if (!listo || publicando) return
    setPublicando(true)
    setErrorPublicar('')
    try {
      await agregarProducto({ nombre: nombre.trim(), marca: marca.trim(), precio, stock, foto })
      setNombre('')
      setMarca('')
      setPrecio(0)
      setStock(0)
      setFoto('')
      setAbierto(false)
      aviso.mostrar('Repuesto publicado en la tienda')
    } catch (error) {
      setErrorPublicar(error instanceof Error ? `${error.message} Puedes tocar "Intentar de nuevo".` : 'No se pudo publicar. Toca "Intentar de nuevo".')
    } finally { setPublicando(false) }
  }

  return (
    <>
      <AppBar sub="Gestión" titulo="Mi tienda" accion={<button type="button" className="a-rol-btn a-rol-btn--gear" onClick={onAjustes} aria-label="Abrir configuración" title="Configuración"><IcAjustes size={25} /></button>} />
      <main className="a-main">
        <div className="a-tienda-cab">
          <div>
            <b>{productos.length} repuestos</b>
            <small>Visibles para tus clientes</small>
          </div>
          <button type="button" className="a-btn a-btn--naranja" onClick={() => setAbierto(true)}>
            + Publicar
          </button>
        </div>

        <div className="a-gestion">
          {productos.map((p) => (
            <div key={p.id} className="a-gestion__item">
              <img src={p.foto} alt="" />
              <span>
                <b>{p.marca || 'Marca por confirmar'} · {p.nombre}</b>
                <strong>{clp(N(p.precio))}</strong>
                <small>{p.stock} unidades</small>
              </span>
              <button type="button" className="a-btn a-btn--fantasma" onClick={() => setProductoEditado(p)}>Editar</button>
              <button
                type="button"
                className="a-borrar"
                onClick={() => quitarProducto(p.id)}
                aria-label={`Quitar ${p.nombre}`}
              >
                <IcBasura size={20} />
              </button>
            </div>
          ))}
        </div>

      </main>

      <Hoja abierta={abierto} onCerrar={() => setAbierto(false)} titulo="Nuevo repuesto">
        <div className="a-form">
          <button type="button" className="a-form__foto" onClick={() => inputRef.current?.click()}>
            {foto ? <img src={foto} alt="Foto del repuesto" /> : <IcFoto size={34} />}
            <span>{foto ? 'Cambiar foto' : 'Sacar o subir foto'}</span>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) elegirFoto(f)
            }}
          />
          <label className="a-form__campo">
            <span>Marca</span>
            <input type="text" value={marca} onChange={(e) => setMarca(e.target.value)} placeholder="Ej: Mademsa" maxLength={191} />
          </label>
          <label className="a-form__campo">
            <span>Nombre</span>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Termocupla universal"
              maxLength={40}
            />
          </label>
          <label className="a-form__campo"><span>Stock inicial</span><input type="number" min="0" max="100000" step="1" value={stock} onChange={(e) => setStock(Math.max(0, Math.floor(Number(e.target.value))))} /></label>
        </div>
        <TecladoPrecio valor={precio} onCambiar={setPrecio} />
        {errorPublicar ? <p className="a-auth__error" role="alert">{errorPublicar}</p> : null}
        <button type="button" className="a-btn a-btn--naranja a-btn--gigante" disabled={!listo || publicando} onClick={() => void publicar()}>
          {publicando ? 'Subiendo...' : errorPublicar ? 'Intentar de nuevo' : 'Publicar en la tienda'}
        </button>
      </Hoja>
      <Hoja abierta={Boolean(productoEditado)} onCerrar={() => setProductoEditado(null)} titulo="Editar repuesto">
        {productoEditado ? <div className="a-form">
          <label className="a-form__campo"><span>Marca registrada</span><input value={productoEditado.marca} onChange={(e) => setProductoEditado({ ...productoEditado, marca: e.target.value })} maxLength={191} /></label>
          <label className="a-form__campo"><span>Nombre</span><input value={productoEditado.nombre} onChange={(e) => setProductoEditado({ ...productoEditado, nombre: e.target.value })} maxLength={191} /></label>
          <label className="a-form__campo"><span>Stock</span><input type="number" min="0" max="100000" step="1" value={productoEditado.stock} onChange={(e) => setProductoEditado({ ...productoEditado, stock: Math.max(0, Math.floor(Number(e.target.value))) })} /></label>
          <TecladoPrecio valor={productoEditado.precio} onCambiar={(precio) => setProductoEditado({ ...productoEditado, precio })} />
          <button type="button" className="a-btn a-btn--naranja a-btn--gigante" onClick={async () => {
            try { await actualizarProducto(productoEditado.id, { nombre: productoEditado.nombre, marca: productoEditado.marca, precio: productoEditado.precio, stock: productoEditado.stock }); setProductoEditado(null); aviso.mostrar('Inventario actualizado') }
            catch (error) { aviso.mostrar(error instanceof Error ? error.message : 'No se pudo actualizar el repuesto') }
          }}>Guardar cambios</button>
        </div> : null}
      </Hoja>
      {aviso.nodo}
    </>
  )
}

function TarifasAdmin({ tarifas, guardar }: { tarifas: Tarifas; guardar: (tarifas: Tarifas) => Promise<void> }) {
  const [domicilio, setDomicilio] = useState(tarifas.domicilio)
  const [reparacion, setReparacion] = useState(tarifas.reparacion)
  const [guardando, setGuardando] = useState(false)
  const aviso = useAviso()
  useEffect(() => { setDomicilio(tarifas.domicilio); setReparacion(tarifas.reparacion) }, [tarifas])
  const guardarCambios = async () => {
    setGuardando(true)
    try { await guardar({ domicilio, reparacion }); aviso.mostrar('Tarifas guardadas para nuevas cotizaciones') }
    catch (error) { aviso.mostrar(error instanceof Error ? error.message : 'No se pudieron guardar las tarifas') }
    finally { setGuardando(false) }
  }
  return (
    <>
      <AppBar sub="Administrador" titulo="Tarifas del servicio" />
      <main className="a-main">
        <section className="a-bloque">
          <h2 className="a-bloque__titulo"><span>1</span> Domicilio</h2>
          <label className="a-form__campo"><span>Valor de visita ($ CLP)</span><input type="number" min="0" step="1000" value={domicilio} onChange={(event) => setDomicilio(Math.max(0, Number(event.target.value)))} /></label>
        </section>
        <section className="a-bloque">
          <h2 className="a-bloque__titulo"><span>2</span> Reparación</h2>
          <label className="a-form__campo"><span>Valor inicial sugerido ($ CLP)</span><input type="number" min="0" step="1000" value={reparacion} onChange={(event) => setReparacion(Math.max(0, Number(event.target.value)))} /></label>
          <p className="a-bloque__pie">El técnico puede ajustar el valor de cada trabajo al cotizar.</p>
        </section>
        <button type="button" className="a-btn a-btn--naranja a-btn--gigante" disabled={guardando} onClick={guardarCambios}>{guardando ? 'Guardando…' : 'Guardar tarifas'}</button>
      </main>
      {aviso.nodo}
    </>
  )
}

function InformesAdmin({ cargar }: { cargar: () => Promise<Informe> }) {
  const [data, setData] = useState<Informe | null>(null)
  const [error, setError] = useState('')
  const [actualizando, setActualizando] = useState(false)
  const actualizar = async () => {
    setActualizando(true)
    try { setData(await cargar()); setError('') }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'No se pudo cargar el informe') }
    finally { setActualizando(false) }
  }
  useEffect(() => { void actualizar() }, [])
  return (
    <>
      <AppBar sub="Administrador · actividad acumulada" titulo="Informes" />
      <main className="a-main">
        {error ? <div className="a-resultado a-resultado--no"><b>No se pudo abrir el informe</b><span>{error}</span></div> : null}
        {!data && !error ? <div className="a-espera"><span className="a-spinner" /><b>Cargando datos</b></div> : null}
        {data ? <>
          <div className="a-stats">
            <div className="a-stat"><strong>{data.solicitudes.total}</strong><span>Solicitudes</span></div>
            <div className="a-stat a-stat--naranja"><strong>{data.solicitudes.nuevas}</strong><span>Nuevas</span></div>
            <div className="a-stat a-stat--verde"><strong>{data.solicitudes.pagadas}</strong><span>Pagadas</span></div>
          </div>
          <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>$</span> Resumen de pagos</h2>
            <div className="a-admin-linea"><span>Ingresos de reparaciones</span><strong>{clp(N(data.solicitudes.ingresos))}</strong></div>
            <div className="a-admin-linea"><span>Pagos Mercado Pago autorizados</span><strong>{data.pagos.autorizados}</strong></div>
            <div className="a-admin-linea"><span>Ingresos Mercado Pago</span><strong>{clp(N(data.pagos.ingresos))}</strong></div>
            <div className="a-admin-linea"><span>Pagos pendientes</span><strong>{data.pagos.pendientes}</strong></div>
          </section>
          <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>✓</span> Solicitudes por estado</h2>
            <div className="a-admin-linea"><span>Cotizadas</span><strong>{data.solicitudes.cotizadas}</strong></div>
            <div className="a-admin-linea"><span>Aceptadas</span><strong>{data.solicitudes.aceptadas}</strong></div>
            <div className="a-admin-linea"><span>Rechazadas</span><strong>{data.solicitudes.rechazadas}</strong></div>
          </section>
          {data.recientes.length ? <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>↻</span> Actividad reciente</h2>
            {data.recientes.map((r) => <div className="a-admin-linea" key={r.id}><span>{r.cliente} · {new Date(r.fecha).toLocaleDateString('es-CL')}</span><strong>{r.total ? clp(N(r.total)) : r.estado}</strong></div>)}
          </section> : null}
        </> : null}
        <button type="button" className="a-btn a-btn--fantasma a-btn--gigante" disabled={actualizando} onClick={() => void actualizar()}>{actualizando ? 'Actualizando…' : 'Actualizar informe'}</button>
      </main>
    </>
  )
}

function UsuariosAdmin() {
  const { listarEquipo, guardarMiembro, quitarMiembro } = useApp()
  const [miembros, setMiembros] = useState<TeamMember[]>([])
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<TeamMember['role']>('tecnico')
  const [ocupado, setOcupado] = useState(false)
  const aviso = useAviso()
  const cargar = async () => setMiembros(await listarEquipo())
  useEffect(() => { void cargar().catch((e) => aviso.mostrar(e instanceof Error ? e.message : 'No se pudo cargar el equipo')) }, [])

  const asignar = async (event: FormEvent) => {
    event.preventDefault()
    setOcupado(true)
    try {
      await guardarMiembro(email.trim(), role)
      setEmail('')
      await cargar()
      aviso.mostrar('Acceso de equipo guardado')
    } catch (e) { aviso.mostrar(e instanceof Error ? e.message : 'No se pudo guardar el acceso') }
    finally { setOcupado(false) }
  }
  const retirar = async (member: TeamMember) => {
    if (member.principal || !window.confirm(`¿Retirar el acceso de ${member.email}?`)) return
    setOcupado(true)
    try { await quitarMiembro(member.email); await cargar(); aviso.mostrar('Acceso retirado') }
    catch (e) { aviso.mostrar(e instanceof Error ? e.message : 'No se pudo retirar el acceso') }
    finally { setOcupado(false) }
  }

  return (
    <>
      <AppBar sub="Administración de accesos" titulo="Equipo" />
      <main className="a-main">
        <section className="a-bloque">
          <h2 className="a-bloque__titulo"><span>+</span> Agregar persona</h2>
          <p className="a-bloque__pie">Escribe el correo de su cuenta. El acceso técnico se activa al iniciar sesión; dueño y desarrollador se configuran por entorno.</p>
          <form className="a-team-form" onSubmit={(event) => void asignar(event)}>
            <label className="a-form__campo"><span>Correo</span><input type="email" required maxLength={320} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="persona@correo.cl" /></label>
            <label className="a-form__campo"><span>Rol</span><select value="tecnico" disabled><option value="tecnico">Técnico</option></select></label>
            <button className="a-btn a-btn--naranja a-btn--gigante" type="submit" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Agregar al equipo'}</button>
          </form>
        </section>
        <section className="a-bloque">
          <h2 className="a-bloque__titulo"><span>{miembros.length}</span> Personas autorizadas</h2>
          {miembros.map((member) => (
            <article className="a-team-member" key={member.email}>
              <div className="a-team-member__info"><b>{member.nombre || member.email}</b><small>{member.email}</small><small>{member.registrado ? 'Cuenta activa' : 'Pendiente de primer inicio de sesión'}</small></div>
              <label className="a-team-member__role"><span>Rol</span><select aria-label={`Rol de ${member.email}`} value="tecnico" disabled><option value="tecnico">Técnico</option></select></label>
              <button className="a-team-member__remove" type="button" disabled={ocupado || member.principal} onClick={() => void retirar(member)}>{member.principal ? 'Principal' : 'Quitar'}</button>
            </article>
          ))}
        </section>
      </main>
      {aviso.nodo}
    </>
  )
}

function VideosAdmin({ cargar }: { cargar: () => Promise<AdminMedia[]> }) {
  const [items, setItems] = useState<AdminMedia[]>([])
  const [ahora, setAhora] = useState(Date.now())
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const actualizar = async () => {
    setOcupado(true)
    try { setItems(await cargar()); setError('') }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'No se pudo cargar la lista') }
    finally { setOcupado(false) }
  }
  useEffect(() => { void actualizar(); const timer = window.setInterval(() => setAhora(Date.now()), 30_000); return () => window.clearInterval(timer) }, [])
  return <>
    <AppBar sub="Privados · acceso con vencimiento" titulo="Videos temporales" />
    <main className="a-main">
      <section className="a-bloque"><p className="a-bloque__pie">El acceso en la app vence cinco días después de la carga; el objeto puede seguir en Storage. La descarga debe realizarse antes del vencimiento. La eliminación física espera una operación de almacenamiento autorizada.</p></section>
      {error ? <div className="a-resultado a-resultado--no"><b>No se cargaron los videos</b><span>{error}</span></div> : null}
      {!items.length && !error ? <Vacio titulo={ocupado ? 'Cargando videos' : 'Sin videos registrados'} texto="Los videos de solicitudes y respuestas aparecerán aquí." icono={<IcCamara size={42} />} /> : null}
      <div className="a-lista">
        {items.map((item) => {
          const remaining = item.venceEn - ahora
          const expired = remaining <= 0
          const dias = Math.floor(Math.max(0, remaining) / 86_400_000)
          const horas = Math.floor((Math.max(0, remaining) % 86_400_000) / 3_600_000)
          const minutos = Math.floor((Math.max(0, remaining) % 3_600_000) / 60_000)
          return <article className="a-bloque a-temporal" key={item.id}>
            <div className="a-sol__top"><b>{item.cliente || 'Solicitud'} · {item.tipo === 'client-video' ? 'Falla' : 'Respuesta LSCh'}</b><span className={`a-chip ${expired ? 'a-chip--rechazada' : 'a-chip--enviada'}`}>{expired ? 'Vencido' : `${dias}d ${horas}h ${minutos}m`}</span></div>
            <small>Cargado {new Date(item.creadoEn).toLocaleString('es-CL')} · {Math.floor(item.duracion / 60)}:{String(item.duracion % 60).padStart(2, '0')}</small>
            {item.solicitudId ? <Reproductor videoId={item.id} /> : <p className="a-bloque__pie">Aún no asociado a una solicitud.</p>}
            {!expired && item.solicitudId ? <DescargaVideo videoId={item.id} /> : null}
            {item.descargadoEn ? <small>Descarga solicitada {new Date(item.descargadoEn).toLocaleString('es-CL')}</small> : <small>Sin descarga registrada</small>}
          </article>
        })}
      </div>
      <button type="button" className="a-btn a-btn--fantasma a-btn--gigante" disabled={ocupado} onClick={() => void actualizar()}>{ocupado ? 'Actualizando…' : 'Actualizar lista'}</button>
    </main>
  </>
}

function PagosAdmin({ cargar }: { cargar: () => Promise<AdminPayment[]> }) {
  const [items, setItems] = useState<AdminPayment[]>([])
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const actualizar = async () => {
    setOcupado(true)
    try { setItems(await cargar()); setError('') }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los pagos') }
    finally { setOcupado(false) }
  }
  useEffect(() => { void actualizar() }, [])
  const etiqueta = (estado: string) => ({ authorized: 'Pagado', pending: 'Pendiente', failed: 'Fallido', cancelled: 'Cancelado' }[estado] || estado)
  return <>
    <AppBar sub="Mercado Pago · referencias de pago" titulo="Pagos y comprobantes" />
    <main className="a-main">
      <section className="a-bloque"><p className="a-bloque__pie">Este listado muestra el estado y la referencia del cobro en Mercado Pago. No emite boletas tributarias SII.</p></section>
      {error ? <div className="a-resultado a-resultado--no"><b>No se cargaron los pagos</b><span>{error}</span></div> : null}
      {!items.length && !error ? <Vacio titulo={ocupado ? 'Cargando pagos' : 'Sin pagos registrados'} texto="Las transacciones iniciadas aparecerán aquí." icono={<span>$</span>} /> : null}
      <div className="a-lista">
        {items.map((item) => <article className="a-bloque a-admin-pago" key={item.id}>
          <div className="a-sol__top"><b>{item.cliente || 'Cliente'}</b><span className={`a-chip ${item.estado === 'authorized' ? 'a-chip--pagada' : 'a-chip--enviada'}`}>{etiqueta(item.estado)}</span></div>
          <strong className="a-cotizacion__num">{clp(N(item.monto))}</strong>
          <small>{item.tipo === 'reparacion' ? `Reparación · ${item.solicitudId.slice(-6).toUpperCase()}` : 'Compra de repuestos'} · {new Date(item.creadoEn).toLocaleString('es-CL')}</small>
          {item.estado === 'authorized' ? <div className="a-admin-linea"><span>Comprobante de pago · orden</span><strong>{item.referencia}</strong></div> : <div className="a-admin-linea"><span>Referencia de compra</span><strong>{item.referencia}</strong></div>}
          {item.comprobanteId ? <a className="a-btn a-btn--fantasma" href={`/api/receipts/${encodeURIComponent(item.comprobanteId)}.pdf`}>Descargar comprobante PDF</a> : null}
          {item.pagadoEn ? <small>Pago confirmado {new Date(item.pagadoEn).toLocaleString('es-CL')}</small> : null}
        </article>)}
      </div>
      <button type="button" className="a-btn a-btn--fantasma a-btn--gigante" disabled={ocupado} onClick={() => void actualizar()}>{ocupado ? 'Actualizando…' : 'Actualizar pagos'}</button>
    </main>
  </>
}

function FinanzasAdmin({ cargar }: { cargar: (month: string) => Promise<AdminFinance> }) {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [data, setData] = useState<AdminFinance | null>(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  useEffect(() => {
    let activo = true
    setCargando(true)
    setData(null)
    void cargar(month).then((result) => { if (activo) { setData(result); setError('') } })
      .catch((reason) => { if (activo) setError(reason instanceof Error ? reason.message : 'No se pudo cargar Finanzas') })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [cargar, month])
  const csvUrl = `/api/admin/finances.csv?month=${encodeURIComponent(month)}`
  const descargarCsv = async () => {
    try {
      const response = await authenticatedFetch(csvUrl)
      if (!response.ok) {
        const data = await response.json().catch(() => ({})) as { error?: string }
        throw new Error(data.error || 'No se pudo descargar el reporte')
      }
      const url = URL.createObjectURL(await response.blob())
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `donsordo-finanzas-${month}.csv`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo descargar el reporte')
    }
  }
  return <>
    <AppBar sub="Acceso exclusivo" titulo="Finanzas" />
    <main className="a-main">
      <label className="a-form__campo"><span>Mes del reporte</span><input type="month" value={month} onChange={(event) => setMonth(event.target.value)} /></label>
      {error ? <div className="a-resultado a-resultado--no" role="alert"><b>No se cargaron las finanzas</b><span>{error}</span></div> : null}
      {cargando && !data ? <div className="a-espera"><span className="a-spinner" /><b>Cargando</b></div> : null}
      {data ? <>
        <div className="a-stats">
          <div className="a-stat"><strong>{N(data.cantidad)}</strong><span>Pagos aprobados</span></div>
          <div className="a-stat a-stat--naranja"><strong>{clp(N((data as any).montoTotal ?? (data as any).totalCobrado))}</strong><span>Total cobrado</span></div>
          <div className="a-stat a-stat--verde"><strong>{clp(N((data as any).saldoDueno ?? (data as any).netoTecnicos ?? (data as any).netoTecnico))}</strong><span>Saldo dueño</span></div>
        </div>
        <section className="a-bloque">
          <h2 className="a-bloque__titulo"><span>$</span> Comisión del desarrollador</h2>
          <div className="a-admin-linea"><span>Porcentaje para nuevos pagos</span><strong>{N(data.porcentajeConfigurado)}%</strong></div>
          <div className="a-admin-linea"><span>Total del mes</span><strong>{clp(N((data as any).comisionDesarrollador ?? (data as any).totalComision))}</strong></div>
          {data.reserva !== undefined ? <div className="a-admin-linea"><span>Reserva impuestos / permisos</span><strong>{clp(N(data.reserva))}</strong></div> : null}
          <p className="a-bloque__pie">Cada orden conserva la tasa aplicada y el desglose calculado al aprobarse.</p>
        </section>
        <button className="a-btn a-btn--naranja a-btn--gigante" type="button" onClick={() => void descargarCsv()}>Descargar Reporte Mensual (CSV)</button>
        {data.ordenes.length ? <section className="a-lista">
          <h2 className="a-lista__titulo">Órdenes pagadas <span>{data.ordenes.length}</span></h2>
          {data.ordenes.map((order) => <article className="a-bloque" key={order.id}>
            <div className="a-sol__top"><b>{order.cliente || 'Cliente'} · {order.tipo === 'reparacion' ? 'Reparación' : 'Tienda'}</b><small>{new Date(order.fecha).toLocaleDateString('es-CL')}</small></div>
            <div className="a-admin-linea"><span>Total bruto</span><strong>{clp(N(order.monto))}</strong></div>
            <div className="a-admin-linea"><span>Desarrollador · {(N(order.tasaBps) / 100).toFixed(2)}%</span><strong>{clp(N(order.comision))}</strong></div>
            {'reserva' in order ? <div className="a-admin-linea"><span>Reserva impuestos / permisos</span><strong>{clp(N((order as any).reserva))}</strong></div> : null}
            <div className="a-admin-linea"><span>Saldo dueño / técnico</span><strong>{clp(N((order as any).saldoDueno ?? (order as any).netoTecnico ?? (order as any).neto))}</strong></div>
          </article>)}
        </section> : <Vacio titulo="Sin pagos aprobados" texto={`No hay órdenes pagadas en ${month}.`} />}
      </> : null}
    </main>
  </>
}

function LogsAdmin({ cargar }: { cargar: () => Promise<AdminLog[]> }) {
  const [items, setItems] = useState<AdminLog[]>([])
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  const actualizar = async () => {
    setCargando(true)
    try { setItems(await cargar()); setError('') }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'No se pudo cargar el registro') }
    finally { setCargando(false) }
  }
  useEffect(() => { void actualizar() }, [])
  return <>
    <AppBar sub="Privado" titulo="Registro de errores" />
    <main className="a-main">
      <section className="a-bloque"><p className="a-bloque__pie">Los errores de pagos se asignan al dueño para su conciliación; los errores generales de plataforma se asignan al desarrollador.</p></section>
      {error ? <div className="a-resultado a-resultado--no"><b>No se pudo abrir el registro</b><span>{error}</span></div> : null}
      {!items.length && !error ? <Vacio titulo={cargando ? 'Cargando registro' : 'Sin errores registrados'} texto="Los errores del backend aparecerán aquí." /> : null}
      {items.map((item) => <article className="a-bloque" key={item.id}>
        <div className="a-sol__top"><b>{item.responsable}</b><small>{new Date(item.fecha).toLocaleString('es-CL')}</small></div>
        <p className="a-bloque__pie">Área: {item.area}</p>
        <pre style={{
          background: '#1f2937',
          color: '#f9fafb',
          padding: '12px 14px',
          borderRadius: 10,
          fontFamily: 'ui-monospace, monospace',
          fontSize: 13,
          lineHeight: 1.4,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          margin: 0,
        }}>{item.mensaje}</pre>
      </article>)}
      <button type="button" className="a-btn a-btn--fantasma a-btn--gigante" disabled={cargando} onClick={() => void actualizar()}>{cargando ? 'Actualizando…' : 'Actualizar registro'}</button>
    </main>
  </>
}
