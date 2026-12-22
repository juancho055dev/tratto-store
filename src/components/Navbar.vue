<template>
  <header class="w-full px-3 py-2 flex items-center justify-between gap-2 bg-oscuro backdrop-blur-md">
    <!-- Izquierda: Logos -->
    <div class="flex items-center shrink-0">
      <div class="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white overflow-hidden flex items-center justify-center shrink-0">
        <img src="/Logo/logo_tratto.png" alt="Logo Tratto" class="w-full h-full object-contain" />
      </div>
      <div class="w-14 sm:w-16 relative ml-2 sm:ml-3 top-0.5">
        <img src="/Logo/logo_tratto_blancoletras.png" alt="Tratto" class="w-full h-auto object-contain" />
        <h2 class="text-white font-Poppins font-medium text-[11px] sm:text-xs leading-none mt-0.5">
          Store
        </h2>
      </div>
    </div>

    <!-- Derecha: Píldora BCV (compacta en 2 líneas) + Cuenta con rol -->
    <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
      <div class="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-full border border-gray-300 shadow-xs">
        <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
        <div class="flex flex-col leading-none font-Poppins">
          <span class="text-[8px] font-bold uppercase tracking-wider text-carbon/60">
            BCV $
          </span>
          <span class="text-[11px] font-semibold text-carbon whitespace-nowrap mt-0.5">
            <template v-if="loading">...</template>
            <template v-else>Bs. {{ bcvRate.toFixed(2) }}</template>
          </span>
        </div>
      </div>

      <button
        type="button"
        @click="router.push(userRole === 'admin' ? '/admin/pedidos' : '/cuenta')"
        aria-label="Cuenta de usuario"
        class="h-9 rounded-full bg-white border border-carbon/10 flex items-center gap-1.5 sm:gap-2 px-1.5 pr-2.5 sm:pr-3 text-carbon hover:bg-carbon hover:text-arena transition-colors shadow-xs cursor-pointer"
      >
        <span
          class="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
          :class="
            userRole === 'admin'
              ? 'bg-amber-400 text-carbon'
              : user
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-arena/70 text-carbon'
          "
        >
          <svg v-if="userRole === 'admin'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-3.5 h-3.5">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            <path d="m9 12 2 2 4-4" />
          </svg>
          <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="w-3.5 h-3.5">
            <circle cx="12" cy="8" r="4" />
            <path d="M20 21a8 8 0 0 0-16 0" />
          </svg>
        </span>

        <span class="text-[11px] font-Poppins leading-none text-left flex flex-col">
          <template v-if="userRole === 'admin'">
            <span class="font-bold text-amber-600 text-[9px] uppercase tracking-wider">Admin</span>
            <span class="font-semibold truncate max-w-[65px] sm:max-w-[75px]">{{ shortName }}</span>
          </template>
          <template v-else-if="user">
            <span class="font-semibold text-emerald-700 text-[9px] uppercase tracking-wider">Cliente</span>
            <span class="font-semibold truncate max-w-[65px] sm:max-w-[75px]">{{ shortName }}</span>
          </template>
          <template v-else>
            <span class="font-semibold">Entrar</span>
          </template>
        </span>
      </button>
    </div>
  </header>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useExchangeRate } from '../composables/useExchangeRate'
import { supabase } from '../lib/supabase'

const router = useRouter()
const { bcvRate, loading, fetchRate } = useExchangeRate()

const user = ref(null)
const userRole = ref(null)
let authListener = null

const shortName = computed(() => {
  if (!user.value) return ''
  const metaName = user.value.user_metadata?.full_name || user.value.user_metadata?.name
  if (metaName) return metaName.split(' ')[0]
  return user.value.email ? user.value.email.split('@')[0] : 'Usuario'
})

async function loadUserRole(currentUser) {
  user.value = currentUser || null
  if (!currentUser?.id) {
    userRole.value = null
    return
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', currentUser.id)
    .maybeSingle()

  userRole.value = profile?.role || 'customer'
}

onMounted(async () => {
  fetchRate()

  const { data } = await supabase.auth.getUser()
  await loadUserRole(data?.user)

  const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
    await loadUserRole(session?.user || null)
  })
  authListener = listener?.subscription
})

onUnmounted(() => {
  if (authListener) authListener.unsubscribe()
})
</script>