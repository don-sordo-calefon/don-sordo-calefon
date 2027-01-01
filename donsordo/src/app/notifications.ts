export async function pedirPermisoNotificaciones() {
  if (typeof Notification === 'undefined') return
  if (Notification.permission === 'granted') return
  if (Notification.permission === 'denied') return
  try {
    await Notification.requestPermission()
  } catch {
    /* sin permiso */
  }
}

let yaInteractuo = false
if (typeof window !== 'undefined') {
  const marcar = () => { yaInteractuo = true }
  window.addEventListener('pointerdown', marcar, { once: true, capture: true })
  window.addEventListener('touchstart', marcar, { once: true, capture: true })
  window.addEventListener('keydown', marcar, { once: true, capture: true })
}

export function notificar(titulo: string, cuerpo: string) {
  // Vibración solo si el usuario ya tocó la pantalla (evita el warning de Chrome)
  if (yaInteractuo && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try { (navigator as any).vibrate([200, 100, 200]) } catch {}
  }
  if (typeof Notification === 'undefined') return
  if (Notification.permission !== 'granted') return
  try {
    new Notification(titulo, { body: cuerpo, icon: '/favicon.ico' })
  } catch {}
}
