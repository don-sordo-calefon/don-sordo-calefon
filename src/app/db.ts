const NOMBRE = 'donsordo'
const VERSION = 1

let cache: Promise<IDBDatabase> | null = null

export function abrirDB(): Promise<IDBDatabase> {
  if (!cache) {
    cache = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB no disponible'))
        return
      }
      const req = indexedDB.open(NOMBRE, VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains('videos')) {
          db.createObjectStore('videos', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('solicitudes')) {
          const s = db.createObjectStore('solicitudes', { keyPath: 'id' })
          s.createIndex('creadaEn', 'creadaEn')
        }
        if (!db.objectStoreNames.contains('productos')) {
          db.createObjectStore('productos', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('usuarios')) {
          db.createObjectStore('usuarios', { keyPath: 'id' })
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }
  return cache
}

export async function leerTodos<T>(store: string): Promise<T[]> {
  const db = await abrirDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction(store, 'readonly').objectStore(store).getAll()
    req.onsuccess = () => resolve(req.result as T[])
    req.onerror = () => reject(req.error)
  })
}

export async function obtener<T>(store: string, id: string): Promise<T | undefined> {
  const db = await abrirDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction(store, 'readonly').objectStore(store).get(id)
    req.onsuccess = () => resolve(req.result as T | undefined)
    req.onerror = () => reject(req.error)
  })
}

export async function guardar<T>(store: string, valor: T): Promise<void> {
  const db = await abrirDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction(store, 'readwrite').objectStore(store).put(valor)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

export async function borrar(store: string, id: string): Promise<void> {
  const db = await abrirDB()
  return new Promise((resolve, reject) => {
    const req = db.transaction(store, 'readwrite').objectStore(store).delete(id)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

export async function vaciarSolicitudes(): Promise<void> {
  const db = await abrirDB()
  await Promise.all(
    ['solicitudes', 'videos'].map(
      (store) =>
        new Promise<void>((resolve, reject) => {
          const req = db.transaction(store, 'readwrite').objectStore(store).clear()
          req.onsuccess = () => resolve()
          req.onerror = () => reject(req.error)
        }),
    ),
  )
}

const canal = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('donsordo-sync') : null

export function avisarCambio() {
  canal?.postMessage({ t: 'cambio', at: Date.now() })
}

export function escucharCambios(cb: () => void) {
  if (!canal) return () => {}
  const handler = () => cb()
  canal.addEventListener('message', handler)
  return () => canal.removeEventListener('message', handler)
}

export const nuevoId = (prefijo: string) =>
  `${prefijo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
