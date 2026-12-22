import { ref, computed } from 'vue'
import { useExchangeRate } from './useExchangeRate'

export const FREE_SHIPPING_THRESHOLD_USD = 50

export const DELIVERY_ZONES = [
  {
    id: 'caracas_centro',
    label: 'Caracas (zonas céntricas)',
    eta: '24h',
    feeUsd: 3,
    note: 'Motorizado directo'
  },
  {
    id: 'altos_mirandinos',
    label: 'Altos Mirandinos / Los Teques',
    eta: '24–48h',
    feeUsd: 3.5,
    note: 'Ruta coordinada'
  },
  {
    id: 'nacional_mrw_zoom',
    label: 'Nacional (MRW / Zoom)',
    eta: '2–4 días',
    feeUsd: 5,
    note: 'Agencia o puerta a puerta'
  }
]

export function useDelivery() {
  const { formatBs } = useExchangeRate()
  const selectedZoneId = ref(DELIVERY_ZONES[0].id)

  const selectedZone = computed(
    () => DELIVERY_ZONES.find((z) => z.id === selectedZoneId.value) || DELIVERY_ZONES[0]
  )

  function getShippingQuote(subtotalUsd = 0) {
    const subtotal = Math.max(0, Number(subtotalUsd) || 0)
    const qualifiesFree = subtotal >= FREE_SHIPPING_THRESHOLD_USD
    const feeUsd = qualifiesFree || subtotal === 0 ? 0 : selectedZone.value.feeUsd
    const missingForFreeUsd = Math.max(0, FREE_SHIPPING_THRESHOLD_USD - subtotal)
    const progressPct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD_USD) * 100))

    return {
      zone: selectedZone.value,
      qualifiesFree,
      feeUsd,
      feeBs: formatBs(feeUsd),
      missingForFreeUsd,
      progressPct
    }
  }

  return {
    zones: DELIVERY_ZONES,
    selectedZoneId,
    selectedZone,
    freeShippingThresholdUsd: FREE_SHIPPING_THRESHOLD_USD,
    getShippingQuote
  }
}