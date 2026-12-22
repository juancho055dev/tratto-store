<script setup>
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { Search, X, SlidersHorizontal } from 'lucide-vue-next'
import ProductCard from '../components/ProductCard.vue'
import CategorySwiper from '../components/CategorySwiper.vue'
import ProductQuickModal from '../components/ProductQuickModal.vue'
import { useCatalogSearch } from '../composables/useCatalogSearch.js'
import { useCart } from '../composables/useCart.js'

const route = useRoute()

const {
  rawInput,
  selectedCategoryId,
  categories,
  products,
  isLoading,
  isFetching,
  onSearchInput,
  selectCategory,
  clearFilters
} = useCatalogSearch()

const { addItem } = useCart()

const selectedProduct = ref(null)
const toastMessage = ref('')

function handleAddedToCart(prod) {
  toastMessage.value = `${prod.name} agregado al carrito`
  setTimeout(() => {
    toastMessage.value = ''
  }, 1800)
}

function handleQuickAdd(prod) {
  addItem(prod, 1, 'default')
  handleAddedToCart(prod)
}

onMounted(() => {
  if (typeof route.query.q === 'string' && route.query.q.trim()) {
    onSearchInput(route.query.q.trim())
  }
})
</script>

<template>
  <div class="min-h-screen bg-[#FAF8F5] text-carbon pb-28">
    <main class="max-w-5xl mx-auto px-4 pt-4 space-y-5">
      <!-- Encabezado -->
      <div class="flex items-center justify-between gap-2">
        <div>
          <h1 class="text-base font-bold font-Poppins text-carbon">Catálogo TRATTO</h1>
          <p class="text-[11px] font-Poppins text-oscuro/60">
            {{ products.length }} productos disponibles · Precios a tasa BCV
          </p>
        </div>

        <button
          v-if="rawInput || selectedCategoryId"
          type="button"
          @click="clearFilters"
          class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-fondo text-[11px] font-semibold font-Poppins text-carbon hover:bg-arena/60 transition cursor-pointer"
        >
          <SlidersHorizontal class="w-3.5 h-3.5" />
          <span>Limpiar</span>
        </button>
      </div>

      <!-- Buscador -->
      <div class="relative flex items-center">
        <Search class="w-4 h-4 text-carbon/45 absolute left-3.5 pointer-events-none" />
        <input
          :value="rawInput"
          @input="onSearchInput($event.target.value)"
          type="text"
          placeholder="Buscar por nombre, estilo o categoría..."
          class="w-full pl-10 pr-16 py-2.5 rounded-2xl bg-white border border-carbon/15 text-sm text-carbon placeholder:text-carbon/40 focus:outline-none focus:border-carbon transition shadow-2xs"
        />
        <span
          v-if="isFetching"
          class="absolute right-9 text-[10px] text-carbon/45 font-medium"
        >
          ...
        </span>
        <button
          v-if="rawInput"
          type="button"
          @click="onSearchInput('')"
          aria-label="Limpiar búsqueda"
          class="absolute right-2.5 w-6 h-6 rounded-full flex items-center justify-center text-carbon/55 hover:bg-arena/70 transition cursor-pointer"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>

      <!-- Categorías -->
      <section>
        <CategorySwiper
          :categories="categories"
          :selected-category-id="selectedCategoryId"
          @select-category="selectCategory"
        />
      </section>

      <!-- Grilla completa -->
      <section class="space-y-3">
        <div v-if="isLoading" class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
          <div
            v-for="n in 8"
            :key="n"
            class="aspect-3/4 rounded-2xl bg-arena/60 animate-pulse"
          />
        </div>

        <div
          v-else-if="products.length === 0"
          class="text-center py-12 px-4 bg-white rounded-3xl border border-fondo space-y-3"
        >
          <p class="text-sm font-Poppins text-carbon/75">
            No hay productos con esos filtros.
          </p>
          <button
            type="button"
            @click="clearFilters"
            class="px-4 py-2 rounded-xl bg-oscuro text-arena font-Poppins text-xs font-semibold cursor-pointer"
          >
            Mostrar todo
          </button>
        </div>

        <div v-else class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
          <ProductCard
            v-for="item in products"
            :key="item.id"
            :product="item"
            @select="(prod) => (selectedProduct = prod)"
            @add-to-cart="handleQuickAdd"
          />
        </div>
      </section>
    </main>

    <!-- Modal rápido para elegir variante y agregar al carrito -->
    <ProductQuickModal
      :product="selectedProduct"
      @close="selectedProduct = null"
      @added="handleAddedToCart"
    />

    <!-- Toast discreto arriba del BottomNav -->
    <div
      v-if="toastMessage"
      class="fixed bottom-22 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-oscuro text-arena border border-amber-400/50 font-Poppins text-xs font-semibold shadow-xl whitespace-nowrap"
    >
      {{ toastMessage }}
    </div>
  </div>
</template>