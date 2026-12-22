<script setup>
import { Swiper, SwiperSlide } from 'swiper/vue'
import { FreeMode } from 'swiper/modules'
import 'swiper/css'
import 'swiper/css/free-mode'
import {
  Shirt,
  Footprints,
  Watch,
  ShoppingBag,
  Sparkles,
  Tag
} from 'lucide-vue-next'

defineProps({
  categories: { type: Array, default: () => [] },
  selectedCategoryId: { type: [String, Number, null], default: null }
})

const emit = defineEmits(['select-category'])

function getCategoryIcon(name = '') {
  const lower = name.toLowerCase()
  if (lower.includes('ropa') || lower.includes('camisa') || lower.includes('franela')) return Shirt
  if (lower.includes('calzado') || lower.includes('zapato') || lower.includes('tenis')) return Footprints
  if (lower.includes('bolso') || lower.includes('cartera') || lower.includes('mochila')) return ShoppingBag
  if (lower.includes('accesorio') || lower.includes('reloj') || lower.includes('gorra')) return Watch
  return Tag
}
</script>

<template>
  <Swiper
    :modules="[FreeMode]"
    :slides-per-view="'auto'"
    :space-between="8"
    :free-mode="true"
    class="w-full py-1"
  >
    <!-- Chip "Todo" -->
    <SwiperSlide class="!w-auto">
      <button
        type="button"
        @click="emit('select-category', null)"
        :class="selectedCategoryId === null
          ? 'bg-oscuro text-arena border-oscuro'
          : 'bg-white text-carbon font-Poppins capitalize border-oscuro/8 hover:bg-arena/50'"
        class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border font-Poppins text-xs font-medium whitespace-nowrap  transition cursor-pointer"
      >
        <Sparkles class="w-3.5 h-3.5" />
        <span>Todo</span>
      </button>
    </SwiperSlide>

    <!-- Chips dinámicos desde Supabase -->
    <SwiperSlide v-for="cat in categories" :key="cat.id" class="!w-auto">
      <button
        type="button"
        @click="emit('select-category', cat.id)"
        :class="selectedCategoryId === cat.id
          ? 'bg-oscuro text-arena border-oscuro'
          : 'bg-white text-carbon font-Poppins capitalize border-oscuro/8 hover:bg-arena/50'"
        class="inline-flex items-center gap-1.5 px-4 py-2 capitalize rounded-full font-Poppins border text-xs font-medium whitespace-nowrap transition cursor-pointer"
      >
        <component :is="getCategoryIcon(cat.name)" class="w-3.5 h-3.5" />
        <span>{{ cat.name }}</span>
      </button>
    </SwiperSlide>
  </Swiper>
</template>