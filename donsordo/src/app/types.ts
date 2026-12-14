export type Rol = 'cliente' | 'tecnico'

export type Estado = 'enviada' | 'respondida' | 'aceptada' | 'rechazada' | 'pagada'

export type VideoRec = {
  id: string
  blob: Blob
  mime: string
  duracion: number
  creadoEn: number
  origen: Rol
}

export type Solicitud = {
  id: string
  clienteId: string
  clienteNombre: string
  rutCliente?: string
  domicilioCliente?: string
  banos?: number | null
  llavesAguaCaliente?: number | null
  creadaEn: number
  estado: Estado
  videoCliente: string
  videoTecnico?: string
  precio?: number
  visitaDomicilio?: number
  precioReparacion?: number
  respondidaEn?: number
  videoVenceEn?: number
  respuestaVenceEn?: number
}

export type Producto = {
  id: string
  nombre: string
  marca: string
  precio: number
  stock: number
  foto: string
  creadoEn: number
}

export type Usuario = {
  id: string
  rol: Rol
  nombre: string
  avatar?: string
}

export const CLIENTE_DEMO: Usuario = {
  id: 'cliente-1',
  rol: 'cliente',
  nombre: 'Camila',
}

export const TECNICO_DEMO: Usuario = {
  id: 'tecnico-1',
  rol: 'tecnico',
  nombre: 'Don Sordo',
}

export const clp = (valor: number) => '$' + Math.round(valor).toLocaleString('es-CL')

export const hace = (ms: number) => {
  const min = Math.max(1, Math.round((Date.now() - ms) / 60000))
  if (min < 60) return `hace ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.round(h / 24)
  return `hace ${d} d`
}
