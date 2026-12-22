<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { Swiper, SwiperSlide } from 'swiper/vue'
import { Autoplay, Pagination, FreeMode } from 'swiper/modules'
import 'swiper/css'
import 'swiper/css/pagination'
import 'swiper/css/free-mode'
import {
  Search,
  X,
  Truck,
  ShieldCheck,
  ArrowRight,
  Flame,
  Tag,
  Sparkles,
  MessageCircle,
  MapPin,
  Clock
} from 'lucide-vue-next'

import ProductCard from '../components/ProductCard.vue'
import CategorySwiper from '../components/CategorySwiper.vue'
import DeliveryPromoSection from '../components/DeliveryPromoSections.vue'
import ProductQuickModal from '../components/ProductQuickModal.vue'
import { useCatalogSearch } from '../composables/useCatalogSearch.js'
import { useCart } from '../composables/useCart.js'

const router = useRouter()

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

const { subtotalUsd, addItem } = useCart()

const selectedProduct = ref(null)
const toastMessage = ref('')

// Solo 6 productos en el Home (2 de ancho x 3 de alto en móvil)
const featuredProducts = computed(() => products.value.slice(0, 6))

// Productos con descuento para el carrusel de Ofertas Relámpago
const offerProducts = computed(() =>
  products.value.filter((p) => Number(p.discount_price) > 0).slice(0, 8)
)

const heroSlides = [
  {
    badge: 'OFERTA FLASH HASTA -30%',
    title: 'Carteras y maquillaje que enamoran',
    subtitle: 'Compra hoy y recibe en Caracas en 24h.',
    cta: 'Ver todo'
  },
  {
    badge: 'NUEVA COLECCIÓN · TRATTO',
    title: 'Esenciales para tu día a día',
    subtitle: 'Precios actualizados a la tasa oficial BCV del día.',
    cta: 'Explorar'
  }
]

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
</script>

<template>
  <div class="min-h-screen bg-[#FAF8F5] text-carbon pb-28">
    <main class="max-w-5xl mx-auto px-4 pt-4 space-y-5">
      <!-- 1. Buscador independiente -->
      <div class="relative flex items-center">
        <Search class="w-4 h-4 text-carbon/45 absolute left-3.5 pointer-events-none" />
        <input
          :value="rawInput"
          @input="onSearchInput($event.target.value)"
          type="text"
          placeholder="Buscar carteras, labiales, ropa..."
          class="w-full pl-10 pr-20 py-2.5 rounded-2xl bg-white border border-carbon/15 text-sm text-carbon placeholder:text-carbon/40 focus:outline-none focus:border-carbon transition shadow-2xs"
        />
        <span
          v-if="isFetching"
          class="absolute right-10 text-[10px] text-carbon/45 font-medium"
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

      <!-- 2. Carrusel de Banner Principal (Swiper) -->
      <section>
        <Swiper
          :modules="[Autoplay, Pagination]"
          :slides-per-view="1"
          :space-between="12"
          :autoplay="{ delay: 4500, disableOnInteraction: false }"
          :pagination="{ clickable: true }"
          class="rounded-3xl overflow-hidden"
        >
          <SwiperSlide v-for="(slide, idx) in heroSlides" :key="idx">
            <div class="bg-oscuro text-arena p-6 md:p-8 min-h-[168px] flex flex-col justify-between gap-3 rounded-3xl">
              <div class="space-y-1.5">
                <span class="inline-block px-2.5 py-0.5 rounded-full bg-red-700 text-white font-Poppins text-[10px] font-bold tracking-wider uppercase">
                  {{ slide.badge }}
                </span>
                <h1 class="text-xl md:text-2xl font-semibold font-Poppins tracking-tight max-w-sm leading-snug">
                  {{ slide.title }}
                </h1>
                <p class="text-xs text-arena/75 font-Poppins max-w-md">
                  {{ slide.subtitle }}
                </p>
              </div>
              <div>
                <button
                  type="button"
                  @click="router.push('/catalogo')"
                  class="px-4 py-1.5 rounded-full bg-amber-400 text-carbon text-xs font-bold hover:bg-amber-400 font-Poppins transition cursor-pointer"
                >
                  {{ slide.cta }}
                </button>
              </div>
            </div>
          </SwiperSlide>
        </Swiper>
      </section>

      <!-- 3. Tarjetas de Beneficios -->
      <section class="grid grid-cols-2 gap-3">
        <div class="bg-white rounded-2xl p-3 border border-fondo shadow flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-xl bg-amber-100 text-red-700 flex items-center justify-center shrink-0">
            <Truck class="w-4 h-4" />
          </div>
          <div class="min-w-0">
            <p class="text-xs font-semibold font-Poppins truncate">Envío en 24hrs</p>
            <p class="text-[10px] text-carbon/55 truncate">Caracas y nacional</p>
          </div>
        </div>

        <div class="bg-white rounded-2xl p-3 border border-fondo shadow flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <ShieldCheck class="w-4 h-4" />
          </div>
          <div class="min-w-0">
            <p class="text-xs font-semibold font-Poppins truncate">Pago a BCV</p>
            <p class="text-[10px] text-oscuro/55 font-Poppins truncate">Pago Móvil / Zelle</p>
          </div>
        </div>
      </section>

      <!-- 4. Carrusel de Categorías independiente (Swiper) -->
      <section>
        <CategorySwiper
          :categories="categories"
          :selected-category-id="selectedCategoryId"
          @select-category="selectCategory"
        />
      </section>

      <!-- 5. Grilla de Productos (Máximo 6: 2 de ancho x 3 de alto) -->
      <section class="space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold font-Poppins tracking-tight">
            {{ selectedCategoryId ? 'Resultados filtrados' : 'Ofertas y más vendidos' }}
          </h2>
          <span class="text-[11px] text-oscuro/55 font-Poppins capitalize">
            Mostrando {{ featuredProducts.length }} de {{ products.length }}
          </span>
        </div>

        <div v-if="isLoading" class="grid grid-cols-2 md:grid-cols-3 gap-3.5">
          <div
            v-for="n in 6"
            :key="n"
            class="aspect-3/4 rounded-2xl bg-arena/60 animate-pulse"
          />
        </div>

        <div
          v-else-if="featuredProducts.length === 0"
          class="text-center py-12 px-4 bg-white rounded-2xl border border-oscuro/50 space-y-3"
        >
          <p class="text-sm text-carbon/70 font-Poppins">
            No encontramos productos que coincidan con tu búsqueda.
          </p>
          <button
            type="button"
            @click="clearFilters"
            class="px-4 py-2 rounded-xl bg-oscuro uppercase text-arena font-Poppins text-xs font-medium hover:opacity-90 transition cursor-pointer"
          >
            Ver todo el catálogo
          </button>
        </div>

        <template v-else>
          <div class="grid grid-cols-2 md:grid-cols-3 gap-3.5">
            <ProductCard
              v-for="item in featuredProducts"
              :key="item.id"
              :product="item"
              @select="(prod) => (selectedProduct = prod)"
              @add-to-cart="handleQuickAdd"
            />
          </div>

          <div class="flex justify-end pt-1">
            <RouterLink
              to="/catalogo"
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-oscuro text-arena font-Poppins text-xs font-semibold hover:opacity-90 active:scale-[0.98] transition shadow"
            >
              <span>Ver todos ({{ products.length }})</span>
              <ArrowRight class="w-3.5 h-3.5" />
            </RouterLink>
          </div>
        </template>
      </section>

      <!-- 6. Banner Promocional Intermedio -->
      <section class="rounded-3xl bg-oscuro text-arena p-5 flex items-center justify-between gap-4 overflow-hidden">
        <div class="space-y-1.5">
          <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-carbon font-Poppins text-[10px] font-bold uppercase">
            <Flame class="w-3 h-3" /> Promo de la semana
          </span>
          <h3 class="text-base font-bold font-Poppins leading-tight">
            Lleva 2 y obtén envío gratis en Caracas
          </h3>
          <p class="text-[11px] text-arena/75 font-Poppins">
            Combina carteras, maquillaje y ropa deportiva.
          </p>
          <RouterLink
            to="/catalogo"
            class="inline-block mt-1 px-3.5 py-1.5 rounded-full bg-white text-carbon font-Poppins text-xs font-bold hover:opacity-90 transition"
          >
            Aprovechar promo
          </RouterLink>
        </div>
        <div class="w-16 h-16 rounded-2xl bg-amber-400/20 border border-amber-400/30 flex items-center justify-center shrink-0">
          <Tag class="w-7 h-7 text-amber-400" />
        </div>
      </section>

      <!-- 7. Carrusel de Ofertas Relámpago (Swiper) -->
      <section v-if="offerProducts.length > 0" class="space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold font-Poppins tracking-tight flex items-center gap-1.5">
            <Flame class="w-4 h-4 text-red-700" />
            <span>Ofertas relámpago</span>
          </h2>
          <RouterLink
            to="/catalogo"
            class="text-[11px] font-semibold font-Poppins text-oscuro/70 hover:text-oscuro"
          >
            Ver más →
          </RouterLink>
        </div>

        <Swiper
          :modules="[FreeMode]"
          :slides-per-view="2.15"
          :space-between="12"
          :free-mode="true"
          class="w-full pb-1"
        >
          <SwiperSlide v-for="item in offerProducts" :key="'offer-' + item.id">
            <ProductCard
              :product="item"
              @select="(prod) => (selectedProduct = prod)"
              @add-to-cart="handleQuickAdd"
            />
          </SwiperSlide>
        </Swiper>
      </section>

      <!-- 8. Bloques visuales por colección -->
      <section class="grid grid-cols-2 gap-3">
        <button
          type="button"
          @click="router.push({ path: '/catalogo', query: { q: 'cartera' } })"
          class="rounded-2xl bg-white border border-fondo shadow p-4 text-left space-y-1 hover:bg-arena/40 transition cursor-pointer"
        >
          <Sparkles class="w-4 h-4 text-red-700" />
          <p class="text-xs font-bold font-Poppins text-carbon">Carteras & Bolsos</p>
          <p class="text-[10px] font-Poppins text-oscuro/55">Explorar colección →</p>
        </button>

        <button
          type="button"
          @click="router.push({ path: '/catalogo', query: { q: 'active' } })"
          class="rounded-2xl bg-white border border-fondo shadow p-4 text-left space-y-1 hover:bg-arena/40 transition cursor-pointer"
        >
          <Sparkles class="w-4 h-4 text-emerald-700" />
          <p class="text-xs font-bold font-Poppins text-carbon">Aura Active</p>
          <p class="text-[10px] font-Poppins text-oscuro/55">Conjuntos y enterizos →</p>
        </button>
      </section>

      <!-- 9. Calculadora / Zonas de Delivery -->
      <DeliveryPromoSection :subtotal-usd="subtotalUsd" />

      <!-- 10. Cierre de atención personalizada por WhatsApp -->
      <section class="rounded-3xl bg-white border border-fondo shadow p-4 flex items-center justify-between gap-3">
        <div class="space-y-0.5 min-w-0">
          <p class="text-xs font-bold font-Poppins text-carbon">
            ¿Dudas con tallas o colores?
          </p>
          <p class="text-[11px] font-Poppins text-oscuro/60 truncate">
            Te asesoramos al momento y confirmamos tu envío.
          </p>
        </div>
        <a
          href="https://wa.me/584120000000?text=Hola%20TRATTO%2C%20tengo%20una%20duda%20con%20un%20producto"
          target="_blank"
          rel="noopener"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-oscuro text-arena font-Poppins text-xs font-semibold hover:opacity-90 active:scale-[0.98] transition shrink-0"
        >
          <MessageCircle class="w-3.5 h-3.5 text-amber-400" />
          <span>Escribir</span>
        </a>
      </section>

      <!-- 11. Mini-footer de marca para cerrar el scroll -->
      <footer class="pt-4 pb-2 border-t border-fondo text-center space-y-2">
        <p class="text-xs font-bold font-Poppins tracking-widest uppercase text-oscuro">
          TRATTO Store
        </p>
        <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[10px] font-Poppins text-oscuro/60">
          <span class="inline-flex items-center gap-1">
            <MapPin class="w-3 h-3" /> Caracas · Los Teques · Nacional
          </span>
          <span class="inline-flex items-center gap-1">
            <Clock class="w-3 h-3" /> Lun–Sáb · 9:00am – 7:00pm
          </span>
        </div>
        <p class="text-[10px] font-Poppins text-oscuro/40">
          Precios calculados a tasa oficial BCV · © 2026 TRATTO
        </p>
      </footer>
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