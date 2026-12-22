<script setup>
import {
  Search,
  X,
  Shirt,
  Footprints,
  Watch,
  ShoppingBag,
  Sparkles,
  Tag
} from 'lucide-vue-next'

const props = defineProps({
  modelValue: { type: String, default: '' },
  categories: { type: Array, default: () => [] },
  selectedCategoryId: { type: [String, Number, null], default: null },
  isFetching: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue', 'select-category', 'clear'])

// Asigna automáticamente un "loguito" según el nombre de la categoría en Supabase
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
  <section class="space-y-3">
    <!-- Barra de búsqueda -->
    <div class="relative flex items-center">
      <Search class="w-4 h-4 text-carbon/45 absolute left-3.5 pointer-events-none" />

      <input
        :value="modelValue"
        @input="emit('update:modelValue', $event.target.value)"
        type="text"
        placeholder="Buscar productos en TRATTO..."
        class="w-full pl-10 pr-20 py-2.5 rounded-2xl bg-white border border-carbon/15 text-sm text-carbon placeholder:text-carbon/40 focus:outline-none focus:border-carbon transition shadow-2xs"
      />

      <!-- Indicador sutil cuando está buscando en Supabase -->
      <span
        v-if="isFetching"
        class="absolute right-10 text-[10px] text-carbon/45 font-medium"
      >
        Buscando...
      </span>

      <button
        v-if="modelValue || selectedCategoryId"
        type="button"
        @click="emit('clear')"
        aria-label="Limpiar filtros"
        class="absolute right-2.5 w-6 h-6 rounded-full flex items-center justify-center text-carbon/55 hover:text-carbon hover:bg-arena/70 transition cursor-pointer"
      >
        <X class="w-3.5 h-3.5" />
      </button>
    </div>

    <!-- Loguitos / Accesos rápidos por categoría real -->
    <div class="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
      <!-- Botón "Todo" -->
      <button
        type="button"
        @click="emit('select-category', null)"
        :class="selectedCategoryId === null
          ? 'bg-carbon text-arena border-carbon'
          : 'bg-white text-carbon border-carbon/15 hover:bg-arena/60'"
        class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-medium whitespace-nowrap transition cursor-pointer shrink-0"
      >
        <Sparkles class="w-3.5 h-3.5" />
        <span>Todo</span>
      </button>

      <!-- Categorías desde Supabase con su ícono -->
      <button
        v-for="cat in categories"
        :key="cat.id"
        type="button"
        @click="emit('select-category', cat.id)"
        :class="selectedCategoryId === cat.id
          ? 'bg-carbon text-arena border-carbon'
          : 'bg-white text-carbon border-carbon/15 hover:bg-arena/60'"
        class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-medium whitespace-nowrap transition cursor-pointer shrink-0"
      >
        <component :is="getCategoryIcon(cat.name)" class="w-3.5 h-3.5" />
        <span>{{ cat.name }}</span>
      </button>
    </div>
  </section>
</template>