import { notificar, pedirPermisoNotificaciones } from './notifications'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Estado, Producto, Solicitud } from './types'
import { authenticatedFetch } from './supabase'
import { finishGlobalLoading, startGlobalLoading, updateGlobalLoading } from './global-loading'

export type AppUser = { openId: string; email: string; name: string; role: 'cliente' | 'tecnico' | 'admin'; roleSelected: boolean }
export type ClientProfile = {
  rut: string
  nombres: string
  domicilio: string
  banos: number | ''
  llavesAguaCaliente: number | ''
  latitude?: number | null
  longitude?: number | null
}
export type TeamMember = { email: string; nombre: string; role: 'tecnico' | 'admin'; registrado: boolean; principal: boolean }
export type Tarifas = { domicilio: number; reparacion: number }
export type Informe = {
  solicitudes: { total: number; nuevas: number; cotizadas: number; aceptadas: number; pagadas: number; rechazadas: number; ingresos: number }
  pagos: { total: number; autorizados: number; pendientes: number; fallidos: number; ingresos: number }
  recientes: Array<{ id: string; cliente: string; estado: string; total: number; fecha: number }>
}
export type Checkout = { url: string; preferenceId: string }
export type AdminMedia = { id: string; tipo: string; duracion: number; creadoEn: number; venceEn: number; descargadoEn: number | null; solicitudId: string; cliente: string }
export type AdminPayment = { id: string; comprobanteId: string; tipo: string; solicitudId: string; monto: number; estado: string; referencia: string; creadoEn: number; pagadoEn: number | null; cliente: string }
export type AdminLog = { id: string; area: string; responsable: string; mensaje: string; fecha: number }
export type AdminFinance = { month: string; porcentajeConfigurado: number; cantidad: number; montoTotal: number; comisionDesarrollador: number; saldoDueno: number; reserva?: number; ordenes: Array<{ id: string; cliente: string; tipo: string; solicitudId: string; monto: number; tasaBps: number; comision: number; saldoDueno: number; reserva?: number; fecha: number; pagoId: string }> }
export type TechEarnings = { cantidad: number; bruto: number; comision: number; reserva?: number; neto: number }
export type Recibo = { id: string; codigo: string; monto: number; tipo: string; solicitudId: string; fecha: number }

export type Adjunto = { mediaId: string; kind: 'video' | 'photo'; mime: string; venceEn?: number }

type Contexto = {
  user: AppUser
  solicitudes: Solicitud[]
  productos: Producto[]
  recibos: Recibo[]
  tarifas: Tarifas
  perfil: ClientProfile | null
  cargando: boolean
  recargar: (silencioso?: boolean) => Promise<void>
  crearSolicitud: (videos: Array<{ blob: Blob; mime: string; seg: number }>, fotos: Array<{ blob: Blob; mime: string }>) => Promise<Solicitud>
  responder: (id: string, blob: Blob, mime: string, duracion: number, precioReparacion: number) => Promise<void>
  decidir: (id: string, estado: Extract<Estado, 'aceptada' | 'rechazada'>) => Promise<void>
  agregarProducto: (p: { nombre: string; marca: string; precio: number; stock: number; foto: string }) => Promise<void>
  actualizarProducto: (id: string, p: { nombre: string; marca: string; precio: number; stock: number }) => Promise<void>
  quitarProducto: (id: string) => Promise<void>
  actualizarTarifas: (tarifas: Tarifas) => Promise<void>
  informe: () => Promise<Informe>
  checkoutReparacion: (solicitudId: string) => Promise<Checkout>
  checkoutTienda: (items: Array<{ id: string; cantidad: number }>) => Promise<Checkout>
  listarEquipo: () => Promise<TeamMember[]>
  guardarMiembro: (email: string, role: TeamMember['role']) => Promise<void>
  quitarMiembro: (email: string) => Promise<void>
  guardarPerfil: (perfil: ClientProfile) => Promise<void>
  listarMediosAdmin: () => Promise<AdminMedia[]>
  listarPagosAdmin: () => Promise<AdminPayment[]>
  listarLogsAdmin: () => Promise<AdminLog[]>
  listarFinanzas: (month: string) => Promise<AdminFinance>
  listarGananciasTecnico: () => Promise<TechEarnings>
  consultarPago: (orderId: string) => Promise<{ id: string; estado: string; monto: number; pagadoEn: number | null }>
}

const Ctx = createContext<Contexto | null>(null)

async function api<T>(path: string, init?: RequestInit, silencioso = false): Promise<T> {
  const response = await authenticatedFetch(path, {
    ...init,
    headers: { ...(init?.body instanceof FormData ? {} : { 'content-type': 'application/json' }), ...init?.headers },
  }, { silent: silencioso })
  if (!response.ok) {
    const message = await response.json().catch(() => ({})) as { error?: string }
    throw new Error(message.error || 'No se pudo completar la operación')
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

function putWithProgress(url: string, contentType: string, blob: Blob, onProgress: (percentage: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('PUT', url)
    request.setRequestHeader('content-type', contentType)
    request.timeout = 180_000
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) onProgress((event.loaded / event.total) * 100)
    }
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve()
      else reject(new Error(`No se pudo guardar el archivo (HTTP ${request.status}). Inténtalo otra vez.`))
    }
    request.onerror = () => reject(new Error('Se perdió la conexión durante la subida. Revisa internet y toca "Intentar de nuevo".'))
    request.ontimeout = () => reject(new Error('La subida tardó demasiado. Revisa internet y toca "Intentar de nuevo".'))
    request.onabort = () => reject(new Error('La subida se canceló. Puedes intentarlo de nuevo.'))
    request.send(blob)
  })
}

async function upload(blob: Blob, purpose: 'client-video' | 'tech-video' | 'product-image' | 'client-photo', duration: number) {
  const maxMB = purpose === 'product-image' || purpose === 'client-photo' ? 8 : 28
  if (blob.size > maxMB * 1024 * 1024) throw new Error('El archivo supera el máximo permitido')
  const mime = blob.type || (purpose === 'product-image' || purpose === 'client-photo' ? 'image/jpeg' : 'video/webm')
  const loadingId = startGlobalLoading('Preparando la subida...')
  try {
    const ticket = await api<{ mediaId: string; putUrl: string; contentType: string }>('/api/media/ticket', {
      method: 'POST', body: JSON.stringify({ purpose, mime, bytes: blob.size, duration }),
    })
    updateGlobalLoading(loadingId, 'Subiendo...', 0)
    await putWithProgress(ticket.putUrl, ticket.contentType, blob, (percentage) => updateGlobalLoading(loadingId, 'Subiendo...', percentage))
    updateGlobalLoading(loadingId, 'Subiendo...', 100)
    await api(`/api/media/${encodeURIComponent(ticket.mediaId)}/complete`, { method: 'POST' }, true)
    return ticket.mediaId
  } finally {
    finishGlobalLoading(loadingId)
  }
}

export function AppProvider({ children, user }: { children: ReactNode; user: AppUser }) {
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([])
  const [productos, setProductos] = useState<Producto[]>([])
  const [recibos, setRecibos] = useState<Recibo[]>([])
  const [tarifas, setTarifas] = useState<Tarifas>({ domicilio: 0, reparacion: 0 })
  const [perfil, setPerfil] = useState<ClientProfile | null>(null)
  const [cargando, setCargando] = useState(true)

  const recargar = useCallback(async (silencioso = false) => {
    try {
      const data = await api<{ solicitudes: (Solicitud & { adjuntos?: Adjunto[] })[]; productos: Producto[]; recibos: Recibo[]; tarifas: Tarifas; perfil: ClientProfile | null }>('/api/data', undefined, silencioso)
      setSolicitudes(data.solicitudes as any)
      setProductos(data.productos)
      setRecibos(data.recibos || [])
      setTarifas(data.tarifas)
      setPerfil(data.perfil)
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    let live = true
    const run = async (silencioso = false) => {
      try { if (live) await recargar(silencioso) } catch (error) { console.error(error) }
    }
    void run()
    const timer = window.setInterval(() => void run(true), 15_000)
    const focus = () => { if (document.visibilityState === 'visible') void run(true) }
    document.addEventListener('visibilitychange', focus)
    return () => { live = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', focus) }
  }, [recargar])

  const prevNuevasRef = useRef(0)
  const prevListasRef = useRef(0)

  useEffect(() => {
    if (user.role === 'admin') return
    void pedirPermisoNotificaciones()
  }, [user.role])

  useEffect(() => {
    if (user.role === 'admin') return
    const nuevas = solicitudes.filter((s) => s.estado === 'enviada').length
    const listas = solicitudes.filter((s) => s.estado === 'respondida').length
    if (user.role === 'tecnico' && nuevas > prevNuevasRef.current) notificar('Don Sordo Calefón', 'Tienes una solicitud nueva')
    if (user.role === 'cliente' && listas > prevListasRef.current) notificar('Don Sordo Calefón', 'Tienes una cotización lista')
    prevNuevasRef.current = nuevas
    prevListasRef.current = listas
  }, [solicitudes, user.role])

  const crearSolicitud = useCallback(async (
    videos: Array<{ blob: Blob; mime: string; seg: number }>,
    fotos: Array<{ blob: Blob; mime: string }>,
  ) => {
    const mediaIds: string[] = []
    for (const v of videos) {
      const video = v.blob.type === v.mime ? v.blob : new Blob([v.blob], { type: v.mime })
      const mediaId = await upload(video, 'client-video', v.seg)
      mediaIds.push(mediaId)
    }
    const photoIds: string[] = []
    for (const f of fotos) {
      const photo = f.blob.type === f.mime ? f.blob : new Blob([f.blob], { type: f.mime })
      const mediaId = await upload(photo, 'client-photo', 0)
      photoIds.push(mediaId)
    }
    const created = await api<{ id: string }>('/api/requests', {
      method: 'POST',
      body: JSON.stringify({ mediaIds, photoIds }),
    })
    await recargar()
    return solicitudes.find((s) => s.id === created.id) || {
      id: created.id, clienteId: user.openId, clienteNombre: user.name, creadaEn: Date.now(), estado: 'enviada', videoCliente: mediaIds[0],
    } as Solicitud
  }, [recargar, solicitudes, user.openId, user.name])

  const responder = useCallback(async (requestId: string, blob: Blob, mime: string, duracion: number, precioReparacion: number) => {
    const video = blob.type === mime ? blob : new Blob([blob], { type: mime })
    const mediaId = await upload(video, 'tech-video', duracion)
    await api(`/api/requests/${encodeURIComponent(requestId)}/quote`, {
      method: 'POST', body: JSON.stringify({ mediaId, repairPrice: precioReparacion }),
    })
    await recargar()
  }, [recargar])

  const decidir = useCallback(async (requestId: string, estado: Extract<Estado, 'aceptada' | 'rechazada'>) => {
    await api(`/api/requests/${encodeURIComponent(requestId)}/decision`, { method: 'PATCH', body: JSON.stringify({ estado }) })
    await recargar()
  }, [recargar])

  const agregarProducto = useCallback(async (product: { nombre: string; marca: string; precio: number; stock: number; foto: string }) => {
    if (!product.foto.startsWith('data:image/')) throw new Error('Selecciona una foto del repuesto')
    const image = await fetch(product.foto).then((response) => response.blob())
    const mediaId = await upload(image, 'product-image', 0)
    await api('/api/products', { method: 'POST', body: JSON.stringify({ nombre: product.nombre, marca: product.marca, precio: product.precio, stock: product.stock, mediaId }) })
    await recargar()
  }, [recargar])

  const quitarProducto = useCallback(async (productId: string) => {
    await api(`/api/products/${encodeURIComponent(productId)}`, { method: 'DELETE' })
    await recargar()
  }, [recargar])

  const actualizarProducto = useCallback(async (productId: string, product: { nombre: string; marca: string; precio: number; stock: number }) => {
    await api(`/api/products/${encodeURIComponent(productId)}`, { method: 'PATCH', body: JSON.stringify(product) })
    await recargar()
  }, [recargar])

  const actualizarTarifas = useCallback(async (values: Tarifas) => {
    const result = await api<Tarifas>('/api/admin/pricing', { method: 'PUT', body: JSON.stringify(values) })
    setTarifas(result)
  }, [])

  const informe = useCallback(() => api<Informe>('/api/admin/reports'), [])
  const checkoutReparacion = useCallback((solicitudId: string) => api<Checkout>('/api/payments/checkout', {
    method: 'POST', body: JSON.stringify({ tipo: 'reparacion', solicitudId, origin: window.location.origin }),
  }), [])
  const checkoutTienda = useCallback((items: Array<{ id: string; cantidad: number }>) => api<Checkout>('/api/payments/checkout', {
    method: 'POST', body: JSON.stringify({ tipo: 'tienda', items, origin: window.location.origin }),
  }), [])
  const listarEquipo = useCallback(() => api<TeamMember[]>('/api/admin/team'), [])
  const guardarMiembro = useCallback(async (email: string, role: TeamMember['role']) => {
    await api('/api/admin/team', { method: 'PUT', body: JSON.stringify({ email, role }) })
  }, [])
  const quitarMiembro = useCallback(async (email: string) => {
    await api('/api/admin/team', { method: 'DELETE', body: JSON.stringify({ email }) })
  }, [])

  const guardarPerfil = useCallback(async (value: ClientProfile) => {
    const saved = await api<ClientProfile>('/api/profile', { method: 'PUT', body: JSON.stringify(value) })
    setPerfil(saved)
  }, [])

  const listarMediosAdmin = useCallback(() => api<AdminMedia[]>('/api/admin/media'), [])
  const listarPagosAdmin = useCallback(() => api<AdminPayment[]>('/api/admin/payments'), [])
  const listarLogsAdmin = useCallback(() => api<AdminLog[]>('/api/admin/logs'), [])
  const listarFinanzas = useCallback((month: string) => api<AdminFinance>(`/api/admin/finances?month=${encodeURIComponent(month)}`), [])
  const listarGananciasTecnico = useCallback(() => api<TechEarnings>('/api/tech/earnings'), [])
  const consultarPago = useCallback((orderId: string) => api<{ id: string; estado: string; monto: number; pagadoEn: number | null }>(`/api/payments/${encodeURIComponent(orderId)}/status`, undefined, true), [])

  const value = useMemo(() => ({ user, solicitudes, productos, recibos, tarifas, perfil, cargando, recargar, crearSolicitud, responder, decidir, agregarProducto, actualizarProducto, quitarProducto, actualizarTarifas, informe, checkoutReparacion, checkoutTienda, listarEquipo, guardarMiembro, quitarMiembro, guardarPerfil, listarMediosAdmin, listarPagosAdmin, listarLogsAdmin, listarFinanzas, listarGananciasTecnico, consultarPago }), [user, solicitudes, productos, recibos, tarifas, perfil, cargando, recargar, crearSolicitud, responder, decidir, agregarProducto, actualizarProducto, quitarProducto, actualizarTarifas, informe, checkoutReparacion, checkoutTienda, listarEquipo, guardarMiembro, quitarMiembro, guardarPerfil, listarMediosAdmin, listarPagosAdmin, listarLogsAdmin, listarFinanzas, listarGananciasTecnico, consultarPago])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp() {
  const context = useContext(Ctx)
  if (!context) throw new Error('useApp debe usarse dentro de AppProvider')
  return context
}
