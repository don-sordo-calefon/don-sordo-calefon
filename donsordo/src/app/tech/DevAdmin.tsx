import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useApp } from '../AppProvider'
import type { AdminLog, AdminPayment } from '../AppProvider'
import { authenticatedFetch } from '../supabase'
import { clp } from '../types'
import { AppBar, TecladoPrecio, useAviso, Vacio, Volver } from '../ui'
import { IcFoto, IcBasura } from '../icons'

type Member = { email: string; nombre: string; role: string; registrado: boolean; principal: boolean; creadoEn: number }

export function DevTecnicos({ onVolver }: { onVolver: () => void }) {
  const [miembros, setMiembros] = useState<Member[]>([])
  const [pendientes, setPendientes] = useState<Member[]>([])
  const [email, setEmail] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const aviso = useAviso()

  const cargar = async () => {
    const r = await authenticatedFetch('/api/admin/team')
    const j = await r.json().catch(() => [])
    if (Array.isArray(j)) {
      setMiembros(j.filter((m: Member) => m.registrado))
      setPendientes(j.filter((m: Member) => !m.registrado))
    }
  }
  useEffect(() => { void cargar().catch(() => {}) }, [])

  const agregar = async (event: FormEvent) => {
    event.preventDefault(); setOcupado(true)
    try {
      await authenticatedFetch('/api/admin/team', {
        method: 'PUT', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), role: 'tecnico' }),
      })
      setEmail(''); await cargar(); aviso.mostrar('Técnico autorizado')
    } catch { aviso.mostrar('No se pudo autorizar') }
    finally { setOcupado(false) }
  }

  const retirar = async (m: Member) => {
    if (m.principal) return
    if (!window.confirm(`¿Retirar acceso de ${m.email}?`)) return
    setOcupado(true)
    try {
      await authenticatedFetch('/api/admin/team', {
        method: 'DELETE', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: m.email }),
      })
      await cargar(); aviso.mostrar('Acceso retirado')
    } catch { aviso.mostrar('No se pudo retirar') }
    finally { setOcupado(false) }
  }

  const rechazar = async (m: Member) => {
    if (!window.confirm(`¿Rechazar registro de ${m.email}?`)) return
    setOcupado(true)
    try {
      await authenticatedFetch('/api/admin/team', {
        method: 'DELETE', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: m.email }),
      })
      await cargar(); aviso.mostrar('Registro rechazado')
    } catch { aviso.mostrar('No se pudo rechazar') }
    finally { setOcupado(false) }
  }

  return (
    <>
      <AppBar sub="Aprobar / rechazar" titulo="Técnicos" />
      <main className="a-main">
        <Volver onIr={onVolver} />
        <section className="a-bloque">
          <h2 className="a-bloque__titulo"><span>⏳</span> Pendientes ({pendientes.length})</h2>
          {pendientes.length === 0 ? <p className="a-bloque__pie">No hay técnicos esperando aprobación.</p> : pendientes.map((m) => (
            <div key={m.email} className="a-admin-linea">
              <span>{m.email}<br /><small style={{ opacity: 0.7 }}>Sin primer inicio</small></span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="a-btn a-btn--naranja" onClick={() => void agregar({ preventDefault() {} } as any)} disabled>Pendiente</button>
                <button type="button" className="a-btn a-btn--fantasma" onClick={() => void rechazar(m)}>Rechazar</button>
              </div>
            </div>
          ))}
        </section>

        <section className="a-bloque">
          <h2 className="a-bloque__titulo"><span>+</span> Autorizar técnico</h2>
          <form className="a-team-form" onSubmit={(e) => void agregar(e)}>
            <label className="a-form__campo"><span>Correo</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tecnico@correo.cl" /></label>
            <button className="a-btn a-btn--naranja a-btn--gigante" disabled={ocupado} type="submit">{ocupado ? 'Guardando…' : 'Autorizar'}</button>
          </form>
        </section>

        <section className="a-bloque">
          <h2 className="a-bloque__titulo"><span>{miembros.length}</span> Técnicos activos</h2>
          {miembros.map((m) => (
            <div key={m.email} className="a-admin-linea">
              <span>{m.nombre || m.email}<br /><small style={{ opacity: 0.7 }}>{m.email}{m.principal ? ' · principal' : ''}</small></span>
              <button type="button" className="a-btn a-btn--fantasma" disabled={m.principal || ocupado} onClick={() => void retirar(m)}>{m.principal ? 'Principal' : 'Quitar'}</button>
            </div>
          ))}
        </section>
      </main>
      {aviso.nodo}
    </>
  )
}

export function DevTransacciones({ onVolver }: { onVolver: () => void }) {
  const [items, setItems] = useState<AdminPayment[]>([])
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const cargar = async () => {
    setCargando(true)
    try {
      const r = await authenticatedFetch('/api/admin/payments')
      const j = await r.json().catch(() => [])
      setItems(Array.isArray(j) ? j : []); setError('')
    } catch (e) { setError(e instanceof Error ? e.message : 'Error') }
    finally { setCargando(false) }
  }
  useEffect(() => { void cargar() }, [])
  const etiqueta = (estado: string) => ({ authorized: 'Pagado', pending: 'Pendiente', failed: 'Fallido', cancelled: 'Cancelado', review_required: 'En revisión' }[estado] || estado)
  return (
    <>
      <AppBar sub="Mercado Pago · todos los cobros" titulo="Transacciones" />
      <main className="a-main">
        <Volver onIr={onVolver} />
        {error ? <div className="a-resultado a-resultado--no"><b>Error</b><span>{error}</span></div> : null}
        {!items.length && !cargando ? <Vacio titulo="Sin transacciones" texto="Las compras y reparaciones pagadas aparecerán aquí." /> : null}
        {items.map((p) => (
          <article key={p.id} className="a-bloque">
            <div className="a-sol__top"><b>{p.cliente || 'Cliente'}</b><span className={`a-chip ${p.estado === 'authorized' ? 'a-chip--pagada' : 'a-chip--enviada'}`}>{etiqueta(p.estado)}</span></div>
            <strong className="a-cotizacion__num">{clp(Number(p.monto || 0))}</strong>
            <small>{p.tipo === 'reparacion' ? 'Reparación' : 'Tienda'} · {new Date(Number(p.creadoEn || 0)).toLocaleString('es-CL')}</small>
          </article>
        ))}
        <button type="button" className="a-btn a-btn--fantasma a-btn--gigante" disabled={cargando} onClick={() => void cargar()}>{cargando ? 'Actualizando…' : 'Actualizar'}</button>
      </main>
    </>
  )
}

export function DevLogs({ onVolver }: { onVolver: () => void }) {
  const [items, setItems] = useState<AdminLog[]>([])
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  const cargar = async () => {
    setCargando(true)
    try {
      const r = await authenticatedFetch('/api/admin/logs')
      const j = await r.json().catch(() => [])
      setItems(Array.isArray(j) ? j : []); setError('')
    } catch (e) { setError(e instanceof Error ? e.message : 'Error') }
    finally { setCargando(false) }
  }
  useEffect(() => { void cargar() }, [])
  return (
    <>
      <AppBar sub="Fallas del sistema" titulo="Registro de errores" />
      <main className="a-main">
        <Volver onIr={onVolver} />
        {error ? <div className="a-resultado a-resultado--no"><b>Error</b><span>{error}</span></div> : null}
        {!items.length && !cargando ? <Vacio titulo="Sin errores" texto="No hay fallas registradas." /> : null}
        {items.map((l) => (
          <article key={l.id} className="a-bloque">
            <div className="a-sol__top"><b>{l.responsable}</b><small>{new Date(l.fecha).toLocaleString('es-CL')}</small></div>
            <p className="a-bloque__pie">Área: {l.area}</p>
            <pre style={{ background: '#1f2937', color: '#f9fafb', padding: '12px 14px', borderRadius: 10, fontFamily: 'ui-monospace, monospace', fontSize: 13, lineHeight: 1.4, whiteSpace: 'pre-wrap', wordBreak: 'break-word', margin: 0 }}>{l.mensaje}</pre>
          </article>
        ))}
        <button type="button" className="a-btn a-btn--fantasma a-btn--gigante" disabled={cargando} onClick={() => void cargar()}>{cargando ? 'Actualizando…' : 'Actualizar'}</button>
      </main>
    </>
  )
}

export function DevTienda({ onVolver }: { onVolver: () => void }) {
  const { productos, agregarProducto, quitarProducto } = useApp()
  const [nombre, setNombre] = useState('')
  const [marca, setMarca] = useState('')
  const [precio, setPrecio] = useState(0)
  const [stock, setStock] = useState(0)
  const [foto, setFoto] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const aviso = useAviso()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const listo = nombre.trim().length > 1 && marca.trim().length > 1 && precio > 0 && stock >= 0 && Boolean(foto)
  const elegirFoto = (file: File) => {
    const lector = new FileReader()
    lector.onload = () => setFoto(String(lector.result))
    lector.readAsDataURL(file)
  }
  const publicar = async () => {
    if (!listo || ocupado) return
    setOcupado(true)
    try {
      await agregarProducto({ nombre: nombre.trim(), marca: marca.trim(), precio, stock, foto })
      setNombre(''); setMarca(''); setPrecio(0); setStock(0); setFoto('')
      aviso.mostrar('Producto publicado')
    } catch (e) { aviso.mostrar(e instanceof Error ? e.message : 'No se pudo publicar') }
    finally { setOcupado(false) }
  }
  return (
    <>
      <AppBar sub="Control de repuestos" titulo="Tienda" />
      <main className="a-main">
        <Volver onIr={onVolver} />
        <section className="a-bloque">
          <h2 className="a-bloque__titulo"><span>{productos.length}</span> Repuestos activos</h2>
          {productos.map((p) => (
            <div key={p.id} className="a-admin-linea">
              <span>{p.marca} · {p.nombre}<br /><small style={{ opacity: 0.7 }}>{clp(Number(p.precio))} · {p.stock} unidades</small></span>
              <button type="button" className="a-btn a-btn--fantasma" onClick={() => void quitarProducto(p.id)}><IcBasura size={18} /> Quitar</button>
            </div>
          ))}
        </section>
        <section className="a-bloque">
          <h2 className="a-bloque__titulo"><span>+</span> Nuevo repuesto</h2>
          <div className="a-form">
            <button type="button" className="a-form__foto" onClick={() => inputRef.current?.click()}>
              {foto ? <img src={foto} alt="Foto del repuesto" /> : <IcFoto size={34} />}
              <span>{foto ? 'Cambiar foto' : 'Sacar o subir foto'}</span>
            </button>
            <input ref={inputRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) elegirFoto(f) }} />
            <label className="a-form__campo"><span>Marca</span><input value={marca} onChange={(e) => setMarca(e.target.value)} maxLength={191} /></label>
            <label className="a-form__campo"><span>Nombre</span><input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={191} /></label>
            <label className="a-form__campo"><span>Stock</span><input type="number" min="0" max="100000" step="1" value={stock} onChange={(e) => setStock(Math.max(0, Math.floor(Number(e.target.value))))} /></label>
          </div>
          <TecladoPrecio valor={precio} onCambiar={setPrecio} />
          <button type="button" className="a-btn a-btn--naranja a-btn--gigante" disabled={!listo || ocupado} onClick={() => void publicar()}>{ocupado ? 'Guardando…' : 'Publicar en tienda'}</button>
        </section>
      </main>
      {aviso.nodo}
    </>
  )
}
