export async function pedirPermisoNotificaciones() {
  if (typeof Notification === 'undefined') return
  if (Notification.permission !== 'default') return
  try { await Notification.requestPermission() } catch {}
}

export function notificar(titulo: string, cuerpo: string) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  try { new Notification(titulo, { body: cuerpo }) } catch {}
}
