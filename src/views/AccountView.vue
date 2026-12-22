<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowLeft,
  Package,
  Clock,
  CheckCircle2,
  CreditCard,
  Loader2,
  ChevronRight,
  ShoppingBag
} from 'lucide-vue-next'
import { supabase } from '../lib/supabase'

const router = useRouter()
const orders = ref([])
const loading = ref(true)
const user = ref(null)

let channel = null

function statusLabel(status) {
  if (status === 'pending_stock' || status === 'pending') return 'Verificando existencia'
  if (status === 'awaiting_payment') return 'Pendiente por pagar'
  if (status === 'payment_submitted') return 'Verificando pago'
  if (status === 'confirmed') return 'Confirmado / Preparando'
  return status || 'En proceso'
}

function statusClass(status) {
  if (status === 'pending_stock' || status === 'pending') return 'bg-amber-100 text-amber-800'
  if (status === 'awaiting_payment') return 'bg-purple-100 text-purple-800'
  if (status === 'payment_submitted') return 'bg-blue-100 text-blue-800'
  if (status === 'confirmed') return 'bg-emerald-100 text-emerald-800'
  return 'bg-gray-100 text-gray-800'
}

function getLocalOrderIds() {
  try {
    const raw = localStorage.getItem('tratto_my_orders')
    const arr = raw ? JSON.parse(raw) : []
    const lastId = localStorage.getItem('tratto_last_order_id')
    if (lastId && !arr.includes(lastId)) arr.unshift(lastId)
    return Array.isArray(arr) ? arr.filter(Boolean) : []
  } catch {
    return []
  }
}

async function fetchMyOrders() {
  loading.value = true
  const { data: authData } = await supabase.auth.getUser()
  user.value = authData?.user || null

  const localIds = getLocalOrderIds()
  let merged = []

  if (user.value?.id) {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('user_id', user.value.id)
      .order('created_at', { ascending: false })

    if (!error && data) merged = [...data]
  }

  if (localIds.length > 0) {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .in('id', localIds)
      .order('created_at', { ascending: false })

    if (!error && data) {
      const existingIds = new Set(merged.map((o) => o.id))
      for (const order of data) {
        if (!existingIds.has(order.id)) merged.push(order)
      }
    }
  }

  merged.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  orders.value = merged
  loading.value = false
}

function subscribeMyOrders() {
  channel = supabase
    .channel('my-orders-live')
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'orders' },
      (payload) => {
        const idx = orders.value.findIndex((o) => o.id === payload.new.id)
        if (idx !== -1) {
          orders.value[idx] = payload.new
        }
      }
    )
    .subscribe()
}

onMounted(async () => {
  await fetchMyOrders()
  subscribeMyOrders()
})

onUnmounted(() => {
  if (channel) supabase.removeChannel(channel)
})
</script>

<template>
  <div class="min-h-screen bg-[#FAF8F5] text-carbon px-4 py-6 pb-28 relative z-0">
    <div class="max-w-md mx-auto space-y-4 relative z-10">
      <header class="flex items-center justify-between">
        <button
          type="button"
          @click="router.push('/')"
          class="inline-flex items-center gap-1.5 text-xs font-semibold font-Poppins text-oscuro/75 hover:text-oscuro cursor-pointer"
        >
          <ArrowLeft class="w-4 h-4" />
          <span>Tienda</span>
        </button>

        <h1 class="text-sm font-bold font-Poppins text-oscuro">Mis compras</h1>
        <div class="w-12" />
      </header>

      <div v-if="loading" class="bg-white rounded-3xl p-8 flex justify-center border border-oscuro/8">
        <Loader2 class="w-6 h-6 animate-spin text-oscuro/50" />
      </div>

      <div
        v-else-if="orders.length === 0"
        class="bg-white rounded-3xl border border-oscuro/8 p-8 text-center space-y-3"
      >
        <div class="w-12 h-12 mx-auto rounded-2xl bg-arena/70 flex items-center justify-center text-oscuro/50">
          <ShoppingBag class="w-6 h-6" />
        </div>
        <h2 class="text-sm font-bold font-Poppins text-oscuro">Aún no tienes compras</h2>
        <p class="text-xs font-Poppins text-oscuro/60">
          Cuando confirmes un pedido, aquí podrás ver su estado en tiempo real y acceder para pagar.
        </p>
        <button
          type="button"
          @click="router.push('/catalogo')"
          class="px-5 py-2 rounded-full bg-oscuro text-arena font-Poppins text-xs font-semibold hover:opacity-90 cursor-pointer"
        >
          Ir al catálogo
        </button>
      </div>

      <div v-else class="space-y-3">
        <RouterLink
          v-for="order in orders"
          :key="order.id"
          :to="`/pedido/${order.id}`"
          class="relative z-10 touch-manipulation block bg-white rounded-2xl border border-oscuro/8 p-4 shadow-xs space-y-2.5 cursor-pointer hover:border-oscuro/25 active:scale-[0.99] transition"
        >
          <div class="flex items-start justify-between gap-2">
            <div>
              <p class="text-xs font-bold font-Poppins text-oscuro flex items-center gap-1.5">
                <Package class="w-3.5 h-3.5 text-oscuro/60" />
                <span>{{ order.order_code || '#' + String(order.id).slice(0, 6).toUpperCase() }}</span>
              </p>
              <p class="text-[10px] font-Poppins text-oscuro/50 mt-0.5">
                {{ order.created_at ? new Date(order.created_at).toLocaleString() : '' }}
              </p>
            </div>

            <span
              :class="statusClass(order.status)"
              class="px-2.5 py-1 rounded-full text-[10px] font-bold font-Poppins shrink-0"
            >
              {{ statusLabel(order.status) }}
            </span>
          </div>

          <div class="flex items-center justify-between pt-2 border-t border-oscuro/6">
            <div>
              <p class="text-xs font-bold font-Poppins text-oscuro">
                ${{ Number(order.total_usd || order.total || 0).toFixed(2) }}
                <span v-if="order.total_bs" class="text-[11px] font-semibold text-emerald-700">
                  · Bs. {{ Number(order.total_bs).toFixed(2) }}
                </span>
              </p>
              <p
                v-if="order.status === 'awaiting_payment'"
                class="text-[10px] font-bold font-Poppins text-purple-700 flex items-center gap-1 mt-0.5"
              >
                <CreditCard class="w-3 h-3" />
                <span>Toca aquí para pagar y enviar GPS</span>
              </p>
              <p
                v-else-if="order.status === 'confirmed'"
                class="text-[10px] font-semibold font-Poppins text-emerald-700 flex items-center gap-1 mt-0.5"
              >
                <CheckCircle2 class="w-3 h-3" />
                <span>Pago verificado</span>
              </p>
              <p
                v-else
                class="text-[10px] font-Poppins text-oscuro/55 flex items-center gap-1 mt-0.5"
              >
                <Clock class="w-3 h-3" />
                <span>Ver seguimiento</span>
              </p>
            </div>

            <ChevronRight class="w-4 h-4 text-oscuro/40 shrink-0" />
          </div>
        </RouterLink>
      </div>
    </div>
  </div>
</template>