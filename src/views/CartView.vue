<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowLeft,
  Trash2,
  Minus,
  Plus,
  Copy,
  Check,
  Truck,
  ShoppingBag,
  Loader2,
  MapPin
} from 'lucide-vue-next'

import { useCart } from '../composables/useCart.js'
import { useExchangeRate } from '../composables/useExchangeRate'
import {
  STORE_COORDS,
  DELIVERY_ZONES,
  haversineKm,
  getZoneByDistanceKm
} from '../composables/useDeliveryQuote'
import { supabase } from '../lib/supabase'

const router = useRouter()
const { items, totalCount, updateQuantity, removeItem, clearCart } = useCart()
const { formatBs, bcvRate } = useExchangeRate()

const FREE_SHIPPING_MIN_USD = 50
const deliveryZones = DELIVERY_ZONES

const selectedZoneId = ref('zona_1')
const paymentMethod = ref('pago_movil')
const copiedField = ref('')

const gpsQuote = ref(null) // { lat, lng, km, zoneId }
const locatingZone = ref(false)
const gpsNotice = ref('')

const lastOrderId = ref(null)
const lastOrderCode = ref('')

const customer = ref({
  name: '',
  phone: '',
  address: ''
})

const isSubmitting = ref(false)
const submitError = ref('')

onMounted(() => {
  lastOrderId.value = localStorage.getItem('tratto_last_order_id')
  lastOrderCode.value = localStorage.getItem('tratto_last_order_code') || ''
})

// Blindaje total contra NaN
function safePrice(item) {
  const n = Number(item?.price ?? item?.discount_price ?? item?.base_price)
  return Number.isFinite(n) && n > 0 ? n : 0
}

function safeQty(item) {
  const n = Number(item?.quantity)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 1
}

function lineTotal(item) {
  return safePrice(item) * safeQty(item)
}

const subtotalUsd = computed(() =>
  items.value.reduce((acc, item) => acc + lineTotal(item), 0)
)

const selectedZone = computed(
  () => deliveryZones.find((z) => z.id === selectedZoneId.value) || deliveryZones[0]
)

const hasFreeShipping = computed(() => subtotalUsd.value >= FREE_SHIPPING_MIN_USD)

const shippingUsd = computed(() => {
  if (items.value.length === 0) return 0
  if (hasFreeShipping.value) return 0
  return selectedZone.value.price
})

const totalUsd = computed(() => subtotalUsd.value + shippingUsd.value)

const freeShippingRemaining = computed(() =>
  Math.max(0, FREE_SHIPPING_MIN_USD - subtotalUsd.value)
)

const freeShippingProgress = computed(() =>
  Math.min(100, Math.round((subtotalUsd.value / FREE_SHIPPING_MIN_USD) * 100))
)

const pagoMovilData = [
  { key: 'banco', label: 'Banco', value: '0102 - Banco de Venezuela' },
  { key: 'telefono', label: 'Teléfono', value: '0424-2392254' },
  { key: 'cedula', label: 'Cédula / RIF', value: 'V-00000000' }
]

const zelleData = [
  { key: 'correo', label: 'Correo Zelle', value: 'pagos@trattostore.com' },
  { key: 'titular', label: 'Titular', value: 'TRATTO STORE' }
]

function estimateDeliveryByGps() {
  if (!navigator.geolocation) {
    gpsNotice.value = 'Tu navegador no soporta GPS; elige tu zona manualmente.'
    return
  }

  locatingZone.value = true
  gpsNotice.value = ''

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords
      const km = haversineKm(STORE_COORDS.lat, STORE_COORDS.lng, latitude, longitude)
      const zone = getZoneByDistanceKm(km)

      gpsQuote.value = {
        lat: latitude,
        lng: longitude,
        km: Number(km.toFixed(1)),
        zoneId: zone.id
      }
      selectedZoneId.value = zone.id
      locatingZone.value = false
    },
    () => {
      locatingZone.value = false
      gpsNotice.value = 'No se pudo leer el GPS. Puedes seleccionar tu zona manualmente.'
    },
    { enableHighAccuracy: true, timeout: 10000 }
  )
}

async function copyText(key, value) {
  try {
    await navigator.clipboard.writeText(value)
    copiedField.value = key
    setTimeout(() => {
      if (copiedField.value === key) copiedField.value = ''
    }, 1800)
  } catch (err) {
    console.error('No se pudo copiar:', err)
  }
}

async function confirmOrder() {
  if (items.value.length === 0 || isSubmitting.value) return
  if (!customer.value.name.trim() || !customer.value.phone.trim()) {
    submitError.value = 'Ingresa tu nombre y teléfono para registrar el pedido.'
    return
  }

  isSubmitting.value = true
  submitError.value = ''

  const orderCode = `TRT-${Math.floor(1000 + Math.random() * 9000)}`
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

  try {
    let profileUserId = null
    const { data: authData } = await supabase.auth.getUser()
    const user = authData?.user

    if (user?.id) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .maybeSingle()

      if (profile?.id) profileUserId = profile.id
    }

    const rate = Number(bcvRate?.value ?? 0)
    const computedBs = rate > 0 ? Number((totalUsd.value * rate).toFixed(2)) : 0

    // 1. Guardar cabecera del pedido con status 'pending_stock'
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert({
        user_id: profileUserId,
        order_code: orderCode,
        customer_name: customer.value.name.trim(),
        customer_phone: customer.value.phone.trim(),
        customer_address: customer.value.address.trim() || 'Por coordinar',
        delivery_address: customer.value.address.trim() || 'Por coordinar',
        delivery_zone: selectedZone.value.label,
        delivery_lat: gpsQuote.value?.lat ?? null,
        delivery_lng: gpsQuote.value?.lng ?? null,
        payment_method: paymentMethod.value,
        subtotal_usd: Number(subtotalUsd.value.toFixed(2)),
        shipping_usd: Number(shippingUsd.value.toFixed(2)),
        total_usd: Number(totalUsd.value.toFixed(2)),
        total_bs: computedBs,
        status: 'pending_stock',
        stock_confirmed: false,
        payment_confirmed: false
      })
      .select()
      .single()

    if (orderError) throw orderError

    // 2. Guardar detalle de productos validando UUID
    const rows = items.value.map((item) => {
      const rawProductId = item.product_id ?? item.id ?? null
      const validProductId =
        typeof rawProductId === 'string' && uuidRegex.test(rawProductId)
          ? rawProductId
          : null

      const rawVariantId = item.variant_id ?? null
      const validVariantId =
        typeof rawVariantId === 'string' && uuidRegex.test(rawVariantId)
          ? rawVariantId
          : null

      return {
        order_id: order.id,
        product_id: validProductId,
        variant_id: validVariantId,
        product_name: item.name,
        variant: item.variant || 'default',
        unit_price_usd: safePrice(item),
        quantity: safeQty(item),
        line_total_usd: lineTotal(item)
      }
    })

    const { error: itemsError } = await supabase.from('order_items').insert(rows)
    if (itemsError) throw itemsError

    // 3. Guardar en historial local del dispositivo (funciona con o sin login)
    try {
      const prev = JSON.parse(localStorage.getItem('tratto_my_orders') || '[]')
      const updated = [order.id, ...prev.filter((id) => id !== order.id)]
      localStorage.setItem('tratto_my_orders', JSON.stringify(updated.slice(0, 20)))
    } catch (e) {
      console.warn('No se pudo guardar el historial local:', e)
    }

    localStorage.setItem('tratto_last_order_id', order.id)
    localStorage.setItem('tratto_last_order_code', order.order_code || '')
    lastOrderId.value = order.id
    lastOrderCode.value = order.order_code || ''

    // 4. Limpiar carrito y redirigir a seguimiento en vivo (GPS + referencia)
    clearCart()
    router.push(`/pedido/${order.id}`)
  } catch (err) {
    console.error('Error al registrar el pedido:', err)
    submitError.value = err?.message || err?.details || 'No se pudo registrar el pedido. Intenta de nuevo.'
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-[#FAF8F5] text-carbon pb-28">
    <main class="max-w-3xl mx-auto px-4 pt-4 space-y-4">
      <header class="flex items-center justify-between gap-2">
        <button
          type="button"
          @click="router.push('/catalogo')"
          class="inline-flex items-center gap-1.5 text-xs font-semibold font-Poppins text-oscuro/75 hover:text-oscuro transition cursor-pointer"
        >
          <ArrowLeft class="w-4 h-4" />
          <span>Seguir comprando</span>
        </button>

        <h1 class="text-sm font-bold font-Poppins text-oscuro">
          Tu carrito ({{ totalCount }})
        </h1>

        <button
          v-if="items.length > 0"
          type="button"
          @click="clearCart"
          class="text-xs font-semibold font-Poppins text-red-600 hover:text-red-700 transition cursor-pointer"
        >
          Vaciar
        </button>
        <div v-else class="w-10" />
      </header>

      <!-- Estado vacío -->
      <section
        v-if="items.length === 0"
        class="bg-white rounded-3xl border border-oscuro/8 shadow-xs p-8 text-center space-y-3"
      >
        <div class="w-12 h-12 mx-auto rounded-2xl bg-arena/70 flex items-center justify-center text-oscuro/50">
          <ShoppingBag class="w-6 h-6" />
        </div>
        <h2 class="text-sm font-bold font-Poppins text-oscuro">Tu carrito está vacío</h2>
        <p class="text-xs font-Poppins text-oscuro/60">
          Agrega tus productos favoritos para calcular tu envío y registrar tu pedido.
        </p>

        <div class="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1">
          <button
            v-if="lastOrderId"
            type="button"
            @click="router.push(`/pedido/${lastOrderId}`)"
            class="w-full sm:w-auto px-5 py-2 rounded-full bg-amber-400 text-carbon font-Poppins text-xs font-bold hover:bg-amber-300 transition cursor-pointer"
          >
            Ver mi pedido en curso {{ lastOrderCode ? `(${lastOrderCode})` : '' }}
          </button>

          <button
            type="button"
            @click="router.push('/cuenta')"
            class="w-full sm:w-auto px-5 py-2 rounded-full bg-[#FAF8F5] border border-oscuro/15 text-oscuro font-Poppins text-xs font-semibold hover:bg-oscuro/5 transition cursor-pointer"
          >
            Mis compras
          </button>

          <button
            type="button"
            @click="router.push('/catalogo')"
            class="w-full sm:w-auto px-5 py-2 rounded-full bg-oscuro text-arena font-Poppins text-xs font-semibold hover:opacity-90 transition cursor-pointer"
          >
            Explorar catálogo
          </button>
        </div>
      </section>

      <!-- Carrito activo -->
      <template v-else>
        <!-- Barra de progreso envío gratis -->
        <section class="bg-white rounded-2xl border border-oscuro/8 shadow-xs p-3.5 space-y-2">
          <div class="flex items-center justify-between text-[11px] font-Poppins">
            <span class="inline-flex items-center gap-1.5 font-semibold text-oscuro">
              <Truck class="w-3.5 h-3.5 text-amber-500" />
              <span v-if="hasFreeShipping">¡Tienes envío gratis en Los Teques!</span>
              <span v-else>Te faltan ${{ freeShippingRemaining.toFixed(2) }} para envío gratis</span>
            </span>
            <span class="font-bold text-oscuro/60">{{ freeShippingProgress }}%</span>
          </div>
          <div class="w-full h-1.5 bg-arena/80 rounded-full overflow-hidden">
            <div
              class="h-full bg-amber-400 rounded-full transition-all duration-300"
              :style="{ width: `${freeShippingProgress}%` }"
            />
          </div>
        </section>

        <!-- Lista de productos -->
        <section class="bg-white rounded-2xl border border-oscuro/8 shadow-xs divide-y divide-oscuro/6">
          <article
            v-for="item in items"
            :key="item.key"
            class="p-3.5 flex items-center gap-3"
          >
            <div class="w-16 h-16 rounded-xl bg-arena/60 overflow-hidden shrink-0">
              <img
                v-if="item.image"
                :src="item.image"
                :alt="item.name"
                class="w-full h-full object-cover"
              />
              <div v-else class="w-full h-full flex items-center justify-center text-[10px] text-oscuro/40">
                Sin foto
              </div>
            </div>

            <div class="flex-1 min-w-0 space-y-1">
              <h3 class="text-xs font-semibold font-Poppins text-oscuro line-clamp-2 leading-snug">
                {{ item.name }}
              </h3>
              <p
                v-if="item.variant && item.variant !== 'default'"
                class="text-[10px] font-Poppins text-oscuro/50"
              >
                Variante: {{ item.variant }}
              </p>

              <div class="flex items-baseline gap-2">
                <span class="text-xs font-bold font-Poppins text-oscuro">
                  ${{ safePrice(item).toFixed(2) }}
                </span>
                <span class="text-[11px] font-Poppins font-medium text-emerald-700">
                  {{ formatBs(lineTotal(item)) }}
                </span>
              </div>

              <div class="flex items-center justify-between pt-1">
                <div class="inline-flex items-center rounded-xl border border-oscuro/10 bg-[#FAF8F5]">
                  <button
                    type="button"
                    @click="updateQuantity(item.key, -1)"
                    class="w-7 h-7 flex items-center justify-center text-oscuro/70 hover:text-oscuro cursor-pointer"
                    aria-label="Disminuir cantidad"
                  >
                    <Minus class="w-3 h-3" />
                  </button>
                  <span class="w-6 text-center text-xs font-bold font-Poppins text-oscuro">
                    {{ safeQty(item) }}
                  </span>
                  <button
                    type="button"
                    @click="updateQuantity(item.key, 1)"
                    class="w-7 h-7 flex items-center justify-center text-oscuro/70 hover:text-oscuro cursor-pointer"
                    aria-label="Aumentar cantidad"
                  >
                    <Plus class="w-3 h-3" />
                  </button>
                </div>

                <button
                  type="button"
                  @click="removeItem(item.key)"
                  class="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition cursor-pointer"
                  aria-label="Eliminar producto"
                >
                  <Trash2 class="w-4 h-4" />
                </button>
              </div>
            </div>
          </article>
        </section>

        <!-- 1. Zona de entrega (Los Teques + GPS) -->
        <section class="bg-white rounded-2xl border border-oscuro/8 shadow-xs p-4 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-xs font-bold font-Poppins text-oscuro">1. Zona de entrega (Los Teques)</h2>
            <button
              type="button"
              @click="estimateDeliveryByGps"
              :disabled="locatingZone"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8F5] border border-oscuro/15 text-[11px] font-semibold font-Poppins text-oscuro hover:bg-oscuro/5 cursor-pointer"
            >
              <Loader2 v-if="locatingZone" class="w-3.5 h-3.5 animate-spin" />
              <MapPin v-else class="w-3.5 h-3.5 text-emerald-600" />
              <span>{{ locatingZone ? 'Calculando...' : 'Calcular con mi GPS' }}</span>
            </button>
          </div>

          <!-- Referencia de precios visible -->
          <div class="bg-[#FAF8F5] rounded-xl p-3 text-[11px] font-Poppins text-oscuro/75 space-y-1 border border-oscuro/6">
            <p>
              <strong>Zona 1</strong> (hasta ~3 km): $2.00 ·
              <strong>Zona 2</strong> (3–6 km): $3.00 ·
              <strong>Zona 3</strong> (periferia/subidas): $4.00
            </p>
            <p v-if="gpsQuote" class="text-emerald-700 font-semibold">
              Distancia estimada desde tienda: {{ gpsQuote.km }} km → sugerida automáticamente.
            </p>
            <p v-else-if="gpsNotice" class="text-amber-700">{{ gpsNotice }}</p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              v-for="zone in deliveryZones"
              :key="zone.id"
              type="button"
              @click="selectedZoneId = zone.id"
              :class="
                selectedZoneId === zone.id
                  ? 'bg-oscuro text-arena border-oscuro'
                  : 'bg-[#FAF8F5] text-oscuro border-oscuro/10 hover:border-oscuro/30'
              "
              class="p-3 rounded-xl border text-left transition cursor-pointer"
            >
              <p class="text-[11px] font-bold font-Poppins leading-snug">
                {{ zone.label }}
              </p>
              <p
                :class="selectedZoneId === zone.id ? 'text-amber-400' : 'text-oscuro/55'"
                class="text-[10px] font-Poppins mt-0.5"
              >
                {{ zone.eta }} · {{ hasFreeShipping ? 'GRATIS' : `$${zone.price.toFixed(2)}` }}
              </p>
            </button>
          </div>
        </section>

        <!-- 2. Tus datos de envío -->
        <section class="bg-white rounded-2xl border border-oscuro/8 shadow-xs p-4 space-y-3">
          <h2 class="text-xs font-bold font-Poppins text-oscuro">2. Tus datos de envío</h2>
          <div class="space-y-2.5">
            <input
              v-model="customer.name"
              type="text"
              placeholder="Nombre y apellido"
              class="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-oscuro/10 text-xs font-Poppins text-oscuro placeholder:text-oscuro/40 focus:outline-none focus:border-oscuro"
            />
            <input
              v-model="customer.phone"
              type="tel"
              placeholder="Teléfono / WhatsApp (ej. 0424...)"
              class="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-oscuro/10 text-xs font-Poppins text-oscuro placeholder:text-oscuro/40 focus:outline-none focus:border-oscuro"
            />
            <textarea
              v-model="customer.address"
              rows="2"
              placeholder="Sector, calle o punto de referencia"
              class="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-oscuro/10 text-xs font-Poppins text-oscuro placeholder:text-oscuro/40 focus:outline-none focus:border-oscuro resize-none"
            />
          </div>
        </section>

        <!-- 3. Método de pago -->
        <section class="bg-white rounded-2xl border border-oscuro/8 shadow-xs p-4 space-y-3">
          <h2 class="text-xs font-bold font-Poppins text-oscuro">3. Método de pago</h2>
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              @click="paymentMethod = 'pago_movil'"
              :class="
                paymentMethod === 'pago_movil'
                  ? 'bg-oscuro text-arena'
                  : 'bg-[#FAF8F5] text-oscuro/70 hover:text-oscuro'
              "
              class="py-2 rounded-xl text-xs font-bold font-Poppins transition cursor-pointer"
            >
              Pago Móvil
            </button>
            <button
              type="button"
              @click="paymentMethod = 'zelle'"
              :class="
                paymentMethod === 'zelle'
                  ? 'bg-oscuro text-arena'
                  : 'bg-[#FAF8F5] text-oscuro/70 hover:text-oscuro'
              "
              class="py-2 rounded-xl text-xs font-bold font-Poppins transition cursor-pointer"
            >
              Zelle
            </button>
          </div>

          <div class="bg-[#FAF8F5] rounded-xl p-3 space-y-2 border border-oscuro/6">
            <p class="text-[11px] font-bold font-Poppins text-oscuro/70">
              {{ paymentMethod === 'pago_movil' ? 'Pago Móvil (tasa BCV)' : 'Zelle (USD)' }}
            </p>

            <div
              v-for="row in paymentMethod === 'pago_movil' ? pagoMovilData : zelleData"
              :key="row.key"
              class="flex items-center justify-between gap-2 text-[11px] font-Poppins"
            >
              <span class="text-oscuro/70 truncate">
                {{ row.label }}: <strong class="text-oscuro">{{ row.value }}</strong>
              </span>
              <button
                type="button"
                @click="copyText(row.key, row.value)"
                class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-oscuro/10 text-[10px] font-semibold text-oscuro hover:bg-arena/40 transition shrink-0 cursor-pointer"
              >
                <Check v-if="copiedField === row.key" class="w-3 h-3 text-emerald-600" />
                <Copy v-else class="w-3 h-3" />
                <span>{{ copiedField === row.key ? 'Copiado' : 'Copiar' }}</span>
              </button>
            </div>
          </div>
        </section>

        <p
          v-if="submitError"
          class="text-xs font-Poppins font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5"
        >
          {{ submitError }}
        </p>

        <!-- Resumen final -->
        <section class="bg-oscuro text-arena rounded-2xl p-4 space-y-3 shadow-lg">
          <div class="space-y-1.5 text-xs font-Poppins">
            <div class="flex items-center justify-between text-arena/75">
              <span>Subtotal</span>
              <span>${{ subtotalUsd.toFixed(2) }}</span>
            </div>
            <div class="flex items-center justify-between text-arena/75">
              <span>Delivery ({{ selectedZone.label }})</span>
              <span>
                {{ shippingUsd === 0 ? 'GRATIS' : `$${shippingUsd.toFixed(2)}` }}
              </span>
            </div>
          </div>

          <div class="pt-2 border-t border-arena/15 flex items-baseline justify-between">
            <span class="text-sm font-bold font-Poppins">Total</span>
            <div class="text-right">
              <p class="text-lg font-bold font-Poppins text-amber-400 leading-none">
                ${{ totalUsd.toFixed(2) }}
              </p>
              <p class="text-[11px] font-Poppins text-arena/70 mt-1">
                {{ formatBs(totalUsd) }}
              </p>
            </div>
          </div>

          <button
            type="button"
            :disabled="isSubmitting"
            @click="confirmOrder"
            class="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] disabled:opacity-60 text-carbon font-Poppins text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Loader2 v-if="isSubmitting" class="w-4 h-4 animate-spin" />
            <span>{{ isSubmitting ? 'Registrando pedido...' : 'Confirmar pedido' }}</span>
          </button>
        </section>
      </template>
    </main>
  </div>
</template>