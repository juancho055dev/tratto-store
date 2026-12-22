<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  MapPin,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Bell,
  Copy,
  Check
} from 'lucide-vue-next'
import { supabase } from '../lib/supabase'
import { requestNotificationPermission, sendPwaNotification } from '../utils/notify'

const route = useRoute()
const router = useRouter()
const orderId = route.params.id

const order = ref(null)
const loading = ref(true)
const submitting = ref(false)
const locating = ref(false)
const notification = ref('')
const errorMsg = ref('')
const copiedKey = ref('')

const form = ref({
  name: '',
  phone: '',
  address: '',
  delivery_lat: null,
  delivery_lng: null,
  payment_method: 'pago_movil',
  payment_reference: ''
})

const pagoMovilData = [
  { key: 'banco', label: 'Banco', value: '0102 - Banco de Venezuela', copyValue: '0102' },
  { key: 'telefono', label: 'Teléfono', value: '0424-2392254', copyValue: '04242392254' },
  { key: 'cedula', label: 'Cédula / RIF', value: 'V-00000000', copyValue: 'V-00000000' }
]

const zelleData = [
  { key: 'correo', label: 'Correo Zelle', value: 'pagos@trattostore.com', copyValue: 'pagos@trattostore.com' },
  { key: 'titular', label: 'Titular', value: 'TRATTO STORE', copyValue: 'TRATTO STORE' }
]

let channel = null
let pollTimer = null

function showToast(msg) {
  notification.value = msg
  setTimeout(() => {
    notification.value = ''
  }, 5000)
}

function handleStatusTransition(prevStatus, updated) {
  if (!updated || prevStatus === updated.status) return

  if (updated.status === 'awaiting_payment') {
    const msg = '¡Existencia confirmada! Ya puedes hacer el Pago Móvil, activar tu GPS y enviar la referencia.'
    showToast(msg)
    sendPwaNotification('Tratto · Existencia confirmada', msg)
  } else if (updated.status === 'payment_submitted') {
    const msg = `Referencia ${updated.payment_reference || ''} enviada. Verificando tu pago.`
    showToast(msg)
    sendPwaNotification('Tratto · Pago en verificación', msg)
  } else if (updated.status === 'confirmed') {
    const msg = '¡Pedido procesado y confirmado! Preparando tu entrega.'
    showToast(msg)
    sendPwaNotification('Tratto · Pedido confirmado', msg)
  }
}

async function copyText(key, value) {
  try {
    await navigator.clipboard.writeText(value)
    copiedKey.value = key
    showToast('Copiado al portapapeles.')
    setTimeout(() => {
      if (copiedKey.value === key) copiedKey.value = ''
    }, 1800)
  } catch (err) {
    console.error('Error al copiar:', err)
  }
}

function syncFormFromOrder(data) {
  form.value.name = data.customer_name || ''
  form.value.phone = data.customer_phone || ''
  form.value.address = data.delivery_address || data.customer_address || ''
  form.value.delivery_lat = data.delivery_lat ?? null
  form.value.delivery_lng = data.delivery_lng ?? null
  form.value.payment_method = data.payment_method || 'pago_movil'
  form.value.payment_reference = data.payment_reference || ''
}

async function fetchOrder({ silent = false } = {}) {
  if (!silent) loading.value = true
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .maybeSingle()

  if (error || !data) {
    if (!silent) errorMsg.value = 'No pudimos encontrar este pedido.'
  } else {
    const prevStatus = order.value?.status
    order.value = data
    if (!silent) syncFormFromOrder(data)
    handleStatusTransition(prevStatus, data)
  }
  if (!silent) loading.value = false
}

function captureLocation() {
  if (!navigator.geolocation) {
    errorMsg.value = 'Tu navegador no soporta geolocalización.'
    return
  }
  locating.value = true
  errorMsg.value = ''

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      form.value.delivery_lat = pos.coords.latitude
      form.value.delivery_lng = pos.coords.longitude
      locating.value = false
      showToast('Ubicación GPS guardada correctamente.')
    },
    () => {
      locating.value = false
      errorMsg.value = 'No pudimos obtener el GPS. Activa la ubicación del teléfono e intenta de nuevo.'
    },
    { enableHighAccuracy: true, timeout: 10000 }
  )
}

async function submitPaymentAndDelivery() {
  if (!form.value.name.trim() || !form.value.phone.trim() || !form.value.address.trim()) {
    errorMsg.value = 'Completa tu nombre, teléfono y dirección de entrega.'
    return
  }
  if (!form.value.payment_reference.trim()) {
    errorMsg.value = 'Ingresa el número de referencia de tu pago.'
    return
  }
  if (form.value.delivery_lat == null || form.value.delivery_lng == null) {
    errorMsg.value = 'Activa tu ubicación GPS antes de enviar el pago para poder ubicar tu entrega.'
    return
  }

  submitting.value = true
  errorMsg.value = ''

  const prevStatus = order.value?.status
  const { data, error } = await supabase
    .from('orders')
    .update({
      customer_name: form.value.name.trim(),
      customer_phone: form.value.phone.trim(),
      customer_address: form.value.address.trim(),
      delivery_address: form.value.address.trim(),
      delivery_lat: form.value.delivery_lat,
      delivery_lng: form.value.delivery_lng,
      payment_method: form.value.payment_method,
      payment_reference: form.value.payment_reference.trim(),
      status: 'payment_submitted',
      payment_submitted_at: new Date().toISOString()
    })
    .eq('id', orderId)
    .select()
    .single()

  submitting.value = false

  if (error) {
    errorMsg.value = 'Error enviando tus datos. Intenta de nuevo.'
    console.error(error)
    return
  }

  order.value = data
  handleStatusTransition(prevStatus, data)
}

function subscribeToOrder() {
  channel = supabase
    .channel(`order-track-${orderId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'orders',
        filter: `id=eq.${orderId}`
      },
      (payload) => {
        const updated = payload.new
        const prevStatus = order.value?.status
        order.value = updated
        handleStatusTransition(prevStatus, updated)
      }
    )
    .subscribe()
}

function startFallbackPolling() {
  pollTimer = setInterval(async () => {
    if (!order.value) return
    if (order.value.status === 'confirmed') return
    await fetchOrder({ silent: true })
  }, 6000)
}

onMounted(async () => {
  await requestNotificationPermission()
  await fetchOrder()
  if (order.value) {
    subscribeToOrder()
    startFallbackPolling()
  }
})

onUnmounted(() => {
  if (channel) supabase.removeChannel(channel)
  if (pollTimer) clearInterval(pollTimer)
})
</script>

<template>
  <div class="min-h-screen bg-[#FAF8F5] text-carbon px-4 py-6">
    <!-- Notificación flotante en tiempo real -->
    <div
      v-if="notification"
      class="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md bg-oscuro text-arena px-4 py-3 rounded-2xl shadow-lg flex items-center gap-2.5 text-xs font-Poppins"
    >
      <Bell class="w-4 h-4 text-amber-400 shrink-0" />
      <span>{{ notification }}</span>
    </div>

    <div class="max-w-md mx-auto space-y-4">
      <button
        type="button"
        @click="router.push('/')"
        class="inline-flex items-center gap-1.5 text-xs font-semibold font-Poppins text-oscuro/75 hover:text-oscuro cursor-pointer"
      >
        <ArrowLeft class="w-4 h-4" />
        <span>Volver a la tienda</span>
      </button>

      <!-- Cargando -->
      <div v-if="loading" class="bg-white rounded-3xl p-8 flex justify-center border border-oscuro/8">
        <Loader2 class="w-6 h-6 animate-spin text-oscuro/50" />
      </div>

      <!-- Error -->
      <div v-else-if="!order" class="bg-white rounded-3xl p-6 text-center border border-oscuro/8">
        <p class="text-sm font-Poppins text-red-600">{{ errorMsg || 'Pedido no encontrado.' }}</p>
      </div>

      <!-- Contenido del Pedido -->
      <div v-else class="space-y-4">
        <div class="bg-white rounded-3xl border border-oscuro/8 p-5 shadow-xs space-y-1.5">
          <p class="text-[10px] font-bold uppercase tracking-wider text-oscuro/50 font-Poppins">
            Seguimiento de pedido
          </p>
          <h1 class="text-lg font-bold font-Poppins text-oscuro">
            Pedido {{ order.order_code || '#' + String(order.id).slice(0, 6).toUpperCase() }}
          </h1>
          <p class="text-xs font-Poppins text-oscuro/75">
            Total:
            <strong>${{ Number(order.total_usd || order.total || 0).toFixed(2) }}</strong>
            <span v-if="order.total_bs" class="text-emerald-700 font-semibold">
              · Bs. {{ Number(order.total_bs).toFixed(2) }}
            </span>
          </p>
        </div>

        <!-- 1. Esperando confirmación de existencia -->
        <div
          v-if="order.status === 'pending_stock' || order.status === 'pending'"
          class="bg-amber-50 border border-amber-200 rounded-3xl p-6 text-center space-y-2"
        >
          <Clock class="w-8 h-8 text-amber-600 mx-auto" />
          <h2 class="text-sm font-bold font-Poppins text-amber-900">Verificando existencia</h2>
          <p class="text-xs font-Poppins text-amber-800/80">
            Estamos revisando tu pedido en tienda. Quédate aquí: en cuanto confirmemos, aparecerán los datos de Pago Móvil, tu GPS y el campo de referencia.
          </p>
        </div>

        <!-- 2. Existencia confirmada -> Datos de pago + GPS + Referencia -->
        <form
          v-else-if="order.status === 'awaiting_payment'"
          @submit.prevent="submitPaymentAndDelivery"
          class="bg-white rounded-3xl border border-oscuro/8 p-5 shadow-xs space-y-4"
        >
          <div class="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 text-xs font-Poppins text-emerald-800">
            <strong>¡Existencia confirmada!</strong> Realiza tu pago con los datos de abajo, activa tu GPS y envía tu referencia para verificación.
          </div>

          <!-- Datos de pago con botón copiar -->
          <div class="space-y-3">
            <div class="flex items-center gap-2 text-xs font-bold font-Poppins text-oscuro">
              <CreditCard class="w-4 h-4" />
              <span>1. Realiza tu pago</span>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <button
                type="button"
                @click="form.payment_method = 'pago_movil'"
                :class="form.payment_method === 'pago_movil' ? 'bg-oscuro text-arena' : 'bg-[#FAF8F5] text-oscuro/70'"
                class="py-2 rounded-xl text-xs font-bold font-Poppins transition cursor-pointer"
              >
                Pago Móvil
              </button>
              <button
                type="button"
                @click="form.payment_method = 'zelle'"
                :class="form.payment_method === 'zelle' ? 'bg-oscuro text-arena' : 'bg-[#FAF8F5] text-oscuro/70'"
                class="py-2 rounded-xl text-xs font-bold font-Poppins transition cursor-pointer"
              >
                Zelle
              </button>
            </div>

            <div class="bg-[#FAF8F5] border border-oscuro/10 rounded-2xl p-3.5 space-y-2">
              <div
                v-for="row in form.payment_method === 'pago_movil' ? pagoMovilData : zelleData"
                :key="row.key"
                class="flex items-center justify-between gap-2 text-[11px] font-Poppins"
              >
                <span class="text-oscuro/75 truncate">
                  {{ row.label }}: <strong class="text-oscuro">{{ row.value }}</strong>
                </span>
                <button
                  type="button"
                  @click="copyText(row.key, row.copyValue)"
                  class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-oscuro/10 text-[10px] font-semibold text-oscuro shrink-0 cursor-pointer"
                >
                  <Check v-if="copiedKey === row.key" class="w-3 h-3 text-emerald-600" />
                  <Copy v-else class="w-3 h-3" />
                  <span>{{ copiedKey === row.key ? 'Copiado' : 'Copiar' }}</span>
                </button>
              </div>
            </div>

            <div>
              <label class="text-[11px] font-semibold font-Poppins text-oscuro/75">
                Número de referencia del pago
              </label>
              <input
                v-model="form.payment_reference"
                type="text"
                required
                placeholder="Ej: 00458912"
                class="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-oscuro/10 text-xs font-Poppins focus:outline-none focus:border-oscuro"
              />
            </div>
          </div>

          <hr class="border-oscuro/8" />

          <!-- Datos de entrega + GPS -->
          <div class="space-y-3">
            <div class="flex items-center gap-2 text-xs font-bold font-Poppins text-oscuro">
              <MapPin class="w-4 h-4" />
              <span>2. Datos y ubicación de entrega</span>
            </div>

            <div>
              <label class="text-[11px] font-semibold font-Poppins text-oscuro/75">Nombre completo</label>
              <input
                v-model="form.name"
                type="text"
                required
                placeholder="Ej: Juan Pérez"
                class="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-oscuro/10 text-xs font-Poppins focus:outline-none focus:border-oscuro"
              />
            </div>

            <div>
              <label class="text-[11px] font-semibold font-Poppins text-oscuro/75">Teléfono / WhatsApp</label>
              <input
                v-model="form.phone"
                type="tel"
                required
                placeholder="Ej: 0414-1234567"
                class="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-oscuro/10 text-xs font-Poppins focus:outline-none focus:border-oscuro"
              />
            </div>

            <div>
              <label class="text-[11px] font-semibold font-Poppins text-oscuro/75">Dirección exacta / punto de referencia</label>
              <textarea
                v-model="form.address"
                rows="2"
                required
                placeholder="Calle, edificio, piso o punto de referencia"
                class="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-oscuro/10 text-xs font-Poppins focus:outline-none focus:border-oscuro"
              />
            </div>

            <button
              type="button"
              @click="captureLocation"
              :disabled="locating"
              class="w-full py-2.5 rounded-xl border border-oscuro/15 bg-[#FAF8F5] text-oscuro font-Poppins text-xs font-semibold flex items-center justify-center gap-2 hover:bg-oscuro/5 cursor-pointer"
            >
              <Loader2 v-if="locating" class="w-4 h-4 animate-spin" />
              <MapPin v-else class="w-4 h-4 text-emerald-600" />
              <span>
                {{
                  form.delivery_lat != null
                    ? 'Ubicación GPS capturada ✓ (Actualizar)'
                    : 'Activar mi ubicación GPS para delivery'
                }}
              </span>
            </button>
          </div>

          <p v-if="errorMsg" class="text-xs font-Poppins text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            {{ errorMsg }}
          </p>

          <button
            type="submit"
            :disabled="submitting"
            class="w-full py-3 rounded-xl bg-oscuro text-arena font-Poppins text-xs font-bold flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            <Loader2 v-if="submitting" class="w-4 h-4 animate-spin" />
            <span>{{ submitting ? 'Enviando...' : 'Verificar pago y enviar ubicación' }}</span>
          </button>
        </form>

        <!-- 3. Pago enviado -> Verificando referencia -->
        <div
          v-else-if="order.status === 'payment_submitted'"
          class="bg-blue-50 border border-blue-200 rounded-3xl p-6 text-center space-y-2"
        >
          <Clock class="w-8 h-8 text-blue-600 mx-auto" />
          <h2 class="text-sm font-bold font-Poppins text-blue-900">Verificando tu pago</h2>
          <p class="text-xs font-Poppins text-blue-800/80">
            Recibimos tu referencia <strong>{{ order.payment_reference }}</strong> y tu GPS. El administrador está confirmando en el banco.
          </p>
        </div>

        <!-- 4. Pedido confirmado y procesado -->
        <div
          v-else-if="order.status === 'confirmed'"
          class="bg-emerald-50 border border-emerald-200 rounded-3xl p-6 text-center space-y-2"
        >
          <CheckCircle2 class="w-10 h-10 text-emerald-600 mx-auto" />
          <h2 class="text-base font-bold font-Poppins text-emerald-900">¡Pedido procesado y confirmado!</h2>
          <p class="text-xs font-Poppins text-emerald-800/80">
            Tu pago fue verificado correctamente. Ya estamos preparando tu entrega.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>