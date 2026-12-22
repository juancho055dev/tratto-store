<script setup>
import { ref, watch, computed } from 'vue'
import { X, ShoppingBag, Check } from 'lucide-vue-next'
import { supabase } from '../lib/supabase' // Ajusta la ruta si tu cliente está en src/supabase.js o similar
import { useCart } from '../composables/useCart.js'
import { useExchangeRate } from '../composables/useExchangeRate.js'

const props = defineProps({
  product: { type: Object, default: null }
})
const emit = defineEmits(['close', 'added'])

const { addItem } = useCart()
const { formatBs } = useExchangeRate()

const variants = ref([])
const selectedVariantId = ref(null)
const loadingVariants = ref(false)
const justAdded = ref(false)

watch(
  () => props.product,
  async (prod) => {
    justAdded.value = false
    variants.value = []
    selectedVariantId.value = null
    if (!prod?.id) return

    loadingVariants.value = true
    const { data } = await supabase
      .from('product_variants')
      .select('id, size, color_name, color_hex, sku, stock, price_override')
      .eq('product_id', prod.id)
      .gt('stock', 0)

    variants.value = data || []
    if (variants.value.length > 0) {
      selectedVariantId.value = variants.value[0].id
    }
    loadingVariants.value = false
  },
  { immediate: true }
)

const activeVariant = computed(() =>
  variants.value.find((v) => v.id === selectedVariantId.value) || null
)

const effectivePriceUsd = computed(() => {
  if (!props.product) return 0
  if (activeVariant.value?.price_override != null) {
    return Number(activeVariant.value.price_override)
  }
  const base = Number(props.product.base_price) || 0
  const discount = Number(props.product.discount_price) || 0
  return discount > 0 && discount < base ? discount : base
})

const mainImage = computed(() => {
  const img = props.product?.images
  if (!img) return ''
  return Array.isArray(img) ? img[0] || '' : String(img)
})

function handleAdd() {
  if (!props.product) return
  const v = activeVariant.value
  const variantLabel = v
    ? [v.size, v.color_name].filter(Boolean).join(' · ')
    : 'default'

  addItem(
    {
      ...props.product,
      base_price: effectivePriceUsd.value,
      discount_price: 0
    },
    1,
    variantLabel
  )

  justAdded.value = true
  emit('added', props.product)
  setTimeout(() => {
    emit('close')
  }, 450)
}
</script>

<template>
  <div
    v-if="product"
    class="fixed inset-0 z-50 bg-oscuro/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
    @click.self="emit('close')"
  >
    <div class="w-full max-w-md bg-white text-carbon rounded-3xl border border-fondo shadow-2xl overflow-hidden">
      <div class="relative aspect-4/3 bg-arena">
        <img
          v-if="mainImage"
          :src="mainImage"
          :alt="product.name"
          class="w-full h-full object-cover"
        />
        <button
          type="button"
          @click="emit('close')"
          class="absolute top-3 right-3 w-8 h-8 rounded-full bg-oscuro/80 text-arena flex items-center justify-center cursor-pointer"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <div class="p-4 space-y-3.5">
        <div class="flex items-start justify-between gap-2">
          <div>
            <h3 class="text-sm font-bold font-Poppins leading-snug">{{ product.name }}</h3>
            <p v-if="product.description" class="text-[11px] font-Poppins text-oscuro/60 line-clamp-2 mt-0.5">
              {{ product.description }}
            </p>
          </div>
          <div class="text-right shrink-0">
            <p class="text-sm font-bold font-Poppins">${{ effectivePriceUsd.toFixed(2) }}</p>
            <p class="text-[10px] font-semibold text-emerald-700">{{ formatBs(effectivePriceUsd) }}</p>
          </div>
        </div>

        <div v-if="loadingVariants" class="text-[11px] font-Poppins text-oscuro/50">
          Cargando opciones...
        </div>

        <div v-else-if="variants.length > 0" class="space-y-1.5">
          <p class="text-[10px] font-bold uppercase tracking-wider text-oscuro/60 font-Poppins">
            Elige variante
          </p>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="v in variants"
              :key="v.id"
              type="button"
              @click="selectedVariantId = v.id"
              :class="selectedVariantId === v.id
                ? 'bg-oscuro text-arena border-oscuro'
                : 'bg-[#FAF8F5] text-carbon border-fondo'"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-semibold font-Poppins cursor-pointer"
            >
              <span
                v-if="v.color_hex"
                class="w-2.5 h-2.5 rounded-full border border-black/15"
                :style="{ backgroundColor: v.color_hex }"
              />
              <span>{{ [v.size, v.color_name].filter(Boolean).join(' · ') || v.sku }}</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          @click="handleAdd"
          class="w-full py-3 rounded-2xl bg-amber-400 text-carbon font-Poppins text-xs font-bold flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
        >
          <Check v-if="justAdded" class="w-4 h-4" />
          <ShoppingBag v-else class="w-4 h-4" />
          <span>{{ justAdded ? 'Agregado al carrito' : 'Agregar al carrito' }}</span>
        </button>
      </div>
    </div>
  </div>
</template>