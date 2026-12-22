// Coordenadas de referencia de Tratto Store (ajusta a tu punto exacto en Campo Elías)
export const STORE_COORDS = {
  lat: 10.3445,
  lng: -67.0442
}

export const DELIVERY_ZONES = [
  {
    id: 'zona_1',
    maxKm: 3,
    label: 'Zona 1: Casco central (hasta ~3 km)',
    eta: 'Campo Elías / Victorino Santaella',
    price: 2.0
  },
  {
    id: 'zona_2',
    maxKm: 6,
    label: 'Zona 2: Intermedia (3 a 6 km)',
    eta: 'Sectores intermedios de Los Teques',
    price: 3.0
  },
  {
    id: 'zona_3',
    maxKm: Infinity,
    label: 'Zona 3: Periferia / difícil acceso',
    eta: 'Subidas o zonas alejadas',
    price: 4.0
  }
]

export function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function getZoneByDistanceKm(km) {
  if (km <= 3) return DELIVERY_ZONES[0]
  if (km <= 6) return DELIVERY_ZONES[1]
  return DELIVERY_ZONES[2]
}