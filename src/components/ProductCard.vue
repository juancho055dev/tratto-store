<script setup>
import { computed } from 'vue'
import { ShoppingBag } from 'lucide-vue-next'
import { useExchangeRate } from '../composables/useExchangeRate'

const props = defineProps({
  product: {
    type: Object,
    required: true
  }
})

const emit = defineEmits(['select', 'add-to-cart'])

const { formatBs } = useExchangeRate()

const mainImage = computed(() => {
  const img = props.product?.images
  if (!img) return ''
  if (Array.isArray(img)) return img[0] || ''
  return String(img).trim()
})

const basePrice = computed(() => {
  const val = Number(props.product?.base_price)
  return Number.isFinite(val) ? val : 0
})

const discountPrice = computed(() => {
  const val = Number(props.product?.discount_price)
  return Number.isFinite(val) ? val : 0
})

const hasDiscount = computed(() => {
  return discountPrice.value > 0 && discountPrice.value < basePrice.value
})

const discountPercent = computed(() => {
  if (!hasDiscount.value || basePrice.value <= 0) return 0
  return Math.round(((basePrice.value - discountPrice.value) / basePrice.value) * 100)
})

const finalPrice = computed(() => {
  return hasDiscount.value ? discountPrice.value : basePrice.value
})

function onCardClick() {
  emit('select', props.product)
}

function onAddClick() {
  emit('add-to-cart', props.product)
}
</script>

<template>
  <article
    @click="onCardClick"
    class="group bg-white rounded-2xl border border-oscuro/8 overflow-hidden shadow-xs hover:shadow-md transition cursor-pointer flex flex-col"
  >
    <!-- Imagen -->
    <div class="relative aspect-3/4 bg-arena/60 overflow-hidden">
      <img
        v-if="mainImage"
        :key="`${product.id}-${mainImage}`"
        :src="mainImage"
        :alt="product.name || 'Producto TRATTO'"
        loading="lazy"
        class="w-full h-full font-Poppins capitalize object-cover group-hover:scale-105 transition duration-500"
      />
      <div v-else class="w-full h-full flex items-center justify-center text-xs text-oscuro/40 font-Poppins">
        Sin imagen
      </div>

      <!-- Badge de descuento -->
      <span
        v-if="hasDiscount"
        class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full font-Poppins shadow bg-red-600 text-white text-[10px] font-bold tracking-wide"
      >
        -{{ discountPercent }}%
      </span>
    </div>

    <!-- Info + Botón Agregar -->
    <div class="p-3 flex-1 flex flex-col justify-between gap-2.5">
      <div>
        <p
          v-if="product.categories?.name"
          class="text-[10px] text-oscuro/50 capitalize tracking-wider font-medium font-Poppins"
        >
          {{ product.categories.name }}
        </p>
        <h3 class="text-xs font-semibold font-Poppins text-oscuro line-clamp-2 mt-0.5 leading-snug">
          {{ product.name }}
        </h3>
      </div>

      <div class="space-y-2 pt-1 border-t border-oscuro/5">
        <div>
          <div class="flex items-baseline gap-1.5">
            <span class="text-sm font-Poppins font-bold text-oscuro">
              ${{ finalPrice.toFixed(2) }}
            </span>
            <span
              v-if="hasDiscount"
              class="text-[11px] text-oscuro/40 font-Poppins line-through"
            >
              ${{ basePrice.toFixed(2) }}
            </span>
          </div>
          <p class="text-[11px] text-emerald-700 font-Poppins font-medium">
            {{ formatBs(finalPrice) }}
          </p>
        </div>

        <button
          type="button"
          @click.stop="onAddClick"
          class="w-full py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-oscuro font-Poppins shadow text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <ShoppingBag class="w-3.5 h-3.5" />
          <span>Agregar</span>
        </button>
      </div>
    </div>
  </article>
</template>