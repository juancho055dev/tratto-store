<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Home, LayoutGrid, ShoppingBag } from 'lucide-vue-next'
import { useCart } from '../composables/useCart'

const route = useRoute()
const { totalCount } = useCart()

const navItems = computed(() => [
  { name: 'Inicio', to: '/', icon: Home, badge: 0 },
  { name: 'Catálogo', to: '/catalogo', icon: LayoutGrid, badge: 0 },
  { name: 'Carrito', to: '/carrito', icon: ShoppingBag, badge: totalCount.value }
])

function isActive(path) {
  return route.path === path
}
</script>

<template>
  <nav
    aria-label="Navegación principal"
    class="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-md pb-[env(safe-area-inset-bottom)]"
  >
    <div class="bg-oscuro/95 backdrop-blur-md text-arena border border-arena/15 rounded-3xl px-2 py-2 shadow-2xl flex items-center justify-around gap-1">
      <RouterLink
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        :class="isActive(item.to)
          ? 'bg-amber-400 text-carbon shadow-sm'
          : 'text-arena/75 hover:text-arena hover:bg-arena/10'"
        class="relative flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl font-Poppins text-xs font-semibold transition-all duration-200 active:scale-95"
      >
        <component :is="item.icon" class="w-4 h-4 shrink-0" />
        <span class="truncate">{{ item.name }}</span>

        <!-- Badge del carrito -->
        <span
          v-if="item.badge > 0"
          :class="isActive(item.to)
            ? 'bg-oscuro text-amber-400'
            : 'bg-amber-400 text-carbon'"
          class="absolute -top-1 right-2 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center leading-none"
        >
          {{ item.badge }}
        </span>
      </RouterLink>
    </div>
  </nav>
</template>