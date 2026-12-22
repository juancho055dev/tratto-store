export async function requestNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return false
  if (Notification.permission === 'granted') return true
  if (Notification.permission !== 'denied') {
    const permission = await Notification.requestPermission()
    return permission === 'granted'
  }
  return false
}

export async function sendPwaNotification(title, body) {
  if (typeof window === 'undefined' || !('Notification' in window)) return
  if (Notification.permission !== 'granted') return

  try {
    // Si tienes Service Worker (PWA instalado), muestra la notificación nativa
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) {
      await reg.showNotification(title, {
        body,
        icon: '/pwa-192x192.png', // Ajusta si tu icono se llama distinto
        vibrate: [200, 100, 200]
      })
      return
    }
  } catch (e) {
    console.warn('Fallback a notificación estándar:', e)
  }

  try {
    new Notification(title, { body })
  } catch (e) {
    console.warn('No se pudo mostrar la notificación:', e)
  }
}