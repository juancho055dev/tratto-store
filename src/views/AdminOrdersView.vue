<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import {
  Bell,
  CheckCircle2,
  MapPin,
  Phone,
  Clock,
  CreditCard,
  Loader2,
  RefreshCw,
  ExternalLink
} from 'lucide-vue-next'
import { supabase } from '../lib/supabase'

const orders = ref([])
const loading = ref(true)
const updatingId = ref(null)
const notification = ref('')

let channel = null

function showToast(msg) {
  notification.value = msg
  setTimeout(() => {
    notification.value = ''
  }, 6000)
}

function statusLabel(status) {
  if (status === 'pending_stock' || status === 'pending') return 'Por confirmar existencia'
  if (status === 'awaiting_payment') return 'Esperando pago y GPS'
  if (status === 'payment_submitted') return 'Pago enviado (Verificar)'
  if (status === 'confirmed') return 'Confirmado y procesado'
  return status || 'Desconocido'
}

function statusClass(status) {
  if (status === 'pending_stock' || status === 'pending') return 'bg-amber-100 text-amber-800'
  if (status === 'awaiting_payment') return 'bg-purple-100 text-purple-800'
  if (status === 'payment_submitted') return 'bg-blue-100 text-blue-800'
  if (status === 'confirmed') return 'bg-emerald-100 text-emerald-800'
  return 'bg-gray-100 text-gray-800'
}

function mapsUrl(order) {
  if (!order.delivery_lat || !order.delivery_lng) return null
  return `https://www.google.com/maps?q=${order.delivery_lat},${order.delivery_lng}`
}

async function fetchOrders() {
  loading.value = true
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error cargando pedidos:', error)
  } else {
    orders.value = data || []
  }
  loading.value = false
}

// Paso 1: Confirmar existencia -> desbloquea Pago Móvil y GPS al cliente
async function confirmStock(orderId) {
  updatingId.value = orderId
  const { error } = await supabase
    .from('orders')
    .update({
      stock_confirmed: true,
      status: 'awaiting_payment'
    })
    .eq('id', orderId)

  updatingId.value = null
  if (error) {
    console.error('Error confirmando existencia:', error)
    showToast('Error al confirmar existencia.')
    return
  }
  showToast('Existencia confirmada. El cliente ya puede pagar y enviar su ubicación.')
}

// Paso 2: Confirmar pago y pedido -> notifica al cliente
async function confirmPaymentAndOrder(orderId) {
  updatingId.value = orderId
  const { error } = await supabase
    .from('orders')
    .update({
      payment_confirmed: true,
      status: 'confirmed',
      confirmed_at: new Date().toISOString()
    })
    .eq('id', orderId)

  updatingId.value = null
  if (error) {
    console.error('Error confirmando pago:', error)
    showToast('Error al confirmar el pago.')
    return
  }
  showToast('¡Pedido confirmado y procesado! El cliente fue notificado.')
}

function subscribeRealtime() {
  channel = supabase
    .channel('admin-orders-realtime')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'orders' },
      (payload) => {
        if (payload.eventType === 'INSERT') {
          orders.value.unshift(payload.new)
          showToast(`Nuevo pedido recibido: ${payload.new.order_code || ''}`)
        } else if (payload.eventType === 'UPDATE') {
          const idx = orders.value.findIndex((o) => o.id === payload.new.id)
          const prevStatus = idx !== -1 ? orders.value[idx].status : null

          if (idx !== -1) {
            orders.value[idx] = payload.new
          } else {
            orders.value.unshift(payload.new)
          }

          if (prevStatus !== 'payment_submitted' && payload.new.status === 'payment_submitted') {
            showToast(
              `Pago recibido · Ref: ${payload.new.payment_reference || 'N/A'} (${payload.new.order_code || ''})`
            )
          }
        } else if (payload.eventType === 'DELETE') {
          orders.value = orders.value.filter((o) => o.id !== payload.old.id)
        }
      }
    )
    .subscribe()
}

onMounted(async () => {
  await fetchOrders()
  subscribeRealtime()
})

onUnmounted(() => {
  if (channel) supabase.removeChannel(channel)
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

    <div class="max-w-3xl mx-auto space-y-4">
      <header class="flex items-center justify-between">
        <div>
          <p class="text-[10px] font-bold uppercase tracking-wider text-oscuro/50 font-Poppins">
            Panel administrador
          </p>
          <h1 class="text-lg font-bold font-Poppins text-oscuro">Pedidos</h1>
        </div>

        <button
          type="button"
          @click="fetchOrders"
          class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-oscuro/10 text-xs font-semibold font-Poppins text-oscuro hover:bg-oscuro/5 cursor-pointer"
        >
          <RefreshCw class="w-3.5 h-3.5" />
          <span>Actualizar</span>
        </button>
      </header>

      <div v-if="loading" class="bg-white rounded-3xl p-8 flex justify-center border border-oscuro/8">
        <Loader2 class="w-6 h-6 animate-spin text-oscuro/50" />
      </div>

      <div
        v-else-if="orders.length === 0"
        class="bg-white rounded-3xl p-8 text-center border border-oscuro/8 text-xs font-Poppins text-oscuro/60"
      >
        Aún no hay pedidos registrados.
      </div>

      <div v-else class="space-y-3">
        <article
          v-for="order in orders"
          :key="order.id"
          class="bg-white rounded-3xl border border-oscuro/8 p-5 shadow-xs space-y-3"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-bold font-Poppins text-oscuro">
                {{ order.order_code || '#' + String(order.id).slice(0, 6).toUpperCase() }}
              </h2>
              <p class="text-[11px] font-Poppins text-oscuro/55">
                {{ order.created_at ? new Date(order.created_at).toLocaleString() : '' }}
              </p>
            </div>

            <span
              :class="statusClass(order.status)"
              class="px-3 py-1 rounded-full text-[10px] font-bold font-Poppins"
            >
              {{ statusLabel(order.status) }}
            </span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-Poppins bg-[#FAF8F5] rounded-2xl p-3.5 border border-oscuro/6">
            <div class="space-y-1">
              <p class="font-bold text-oscuro">{{ order.customer_name || 'Sin nombre' }}</p>
              <p v-if="order.customer_phone" class="flex items-center gap-1.5 text-oscuro/75">
                <Phone class="w-3.5 h-3.5" />
                <span>{{ order.customer_phone }}</span>
              </p>
              <p class="text-oscuro/70">
                {{ order.delivery_address || order.customer_address || 'Dirección por coordinar' }}
              </p>
              <a
                v-if="mapsUrl(order)"
                :href="mapsUrl(order)"
                target="_blank"
                class="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline pt-1"
              >
                <MapPin class="w-3.5 h-3.5" />
                <span>Abrir ubicación en Google Maps</span>
                <ExternalLink class="w-3 h-3" />
              </a>
            </div>

            <div class="space-y-1 sm:text-right">
              <p class="text-sm font-bold text-oscuro">
                ${{ Number(order.total_usd || order.total || 0).toFixed(2) }}
              </p>
              <p v-if="order.total_bs" class="text-[11px] font-semibold text-emerald-700">
                Bs. {{ Number(order.total_bs).toFixed(2) }}
              </p>
              <p v-if="order.payment_method" class="flex sm:justify-end items-center gap-1 text-oscuro/75">
                <CreditCard class="w-3.5 h-3.5" />
                <span>{{ order.payment_method === 'pago_movil' ? 'Pago Móvil' : order.payment_method }}</span>
              </p>
              <p v-if="order.payment_reference" class="text-xs font-bold text-blue-700">
                Ref: {{ order.payment_reference }}
              </p>
            </div>
          </div>

          <!-- Botones de acción según el paso -->
          <div class="flex flex-wrap gap-2 pt-1">
            <button
              v-if="order.status === 'pending_stock' || order.status === 'pending'"
              type="button"
              :disabled="updatingId === order.id"
              @click="confirmStock(order.id)"
              class="flex-1 py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-carbon font-Poppins text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <Loader2 v-if="updatingId === order.id" class="w-4 h-4 animate-spin" />
              <Clock v-else class="w-4 h-4" />
              <span>Confirmar existencia</span>
            </button>

            <button
              v-else-if="order.status === 'payment_submitted'"
              type="button"
              :disabled="updatingId === order.id"
              @click="confirmPaymentAndOrder(order.id)"
              class="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-Poppins text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <Loader2 v-if="updatingId === order.id" class="w-4 h-4 animate-spin" />
              <CheckCircle2 v-else class="w-4 h-4" />
              <span>Confirmar pago y pedido</span>
            </button>
          </div>
        </article>
      </div>
    </div>
  </div>
</template>