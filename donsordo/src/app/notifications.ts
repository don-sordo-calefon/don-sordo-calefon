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

export function notificar(titulo: string, cuerpo: string) {
  // Vibración siempre que se llame
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try { (navigator as any).vibrate([200, 100, 200]) } catch {}
  }
  // Notificación del navegador si hay permiso
  if (typeof Notification === 'undefined') return
  if (Notification.permission !== 'granted') return
  try {
    new Notification(titulo, { body: cuerpo, icon: '/favicon.ico' })
  } catch {
    /* sin notificación */
  }
}
