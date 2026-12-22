<script setup>
import { computed } from 'vue'
import { Truck, CheckCircle2 } from 'lucide-vue-next'
import { useDelivery } from '../composables/useDelivery'
import { useExchangeRate } from '../composables/useExchangeRate'

const props = defineProps({
  subtotalUsd: {
    type: Number,
    default: 0
  }
})

const { zones, selectedZoneId, freeShippingThresholdUsd, getShippingQuote } = useDelivery()
const { formatBs } = useExchangeRate()

const quote = computed(() => getShippingQuote(props.subtotalUsd))
</script>

<template>
  <section class="rounded-3xl bg-white border border-fondo shadow p-4 space-y-3.5">
    <div class="flex items-start justify-between gap-2">
      <div class="flex items-center gap-2.5">
        <div class="w-9 h-9 rounded-2xl bg-oscuro text-arena flex items-center justify-center shrink-0">
          <Truck class="w-4 h-4 text-amber-400" />
        </div>
        <div>
          <h2 class="text-sm font-bold font-Poppins text-carbon leading-tight">
            Delivery a tarifas claras
          </h2>
          <p class="text-[11px] font-Poppins text-oscuro/60">
            Gratis desde ${{ freeShippingThresholdUsd }} · Tasa BCV al día
          </p>
        </div>
      </div>

      <span
        v-if="quote.qualifiesFree"
        class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-Poppins text-[10px] font-bold shrink-0"
      >
        <CheckCircle2 class="w-3 h-3" /> Gratis
      </span>
    </div>

    <!-- Selector de zona -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
      <button
        v-for="zone in zones"
        :key="zone.id"
        type="button"
        @click="selectedZoneId = zone.id"
        :class="selectedZoneId === zone.id
          ? 'bg-oscuro text-arena border-oscuro'
          : 'bg-[#FAF8F5] text-carbon border-fondo hover:bg-arena/50'"
        class="rounded-2xl border p-2.5 text-left transition cursor-pointer"
      >
        <p class="text-[11px] font-bold font-Poppins leading-snug">
          {{ zone.label }}
        </p>
        <p
          class="text-[10px] font-Poppins mt-0.5"
          :class="selectedZoneId === zone.id ? 'text-amber-400' : 'text-oscuro/60'"
        >
          {{ zone.eta }} · ${{ zone.feeUsd.toFixed(2) }}
        </p>
      </button>
    </div>

    <!-- Barra de progreso hacia envío gratis -->
    <div class="space-y-1.5 pt-1">
      <div class="flex items-center justify-between text-[11px] font-Poppins">
        <span v-if="quote.qualifiesFree" class="text-emerald-700 font-semibold">
          ¡Ya calificas para envío gratis en tu pedido!
        </span>
        <span v-else class="text-carbon/75">
          Te faltan <strong class="text-carbon">${{ quote.missingForFreeUsd.toFixed(2) }}</strong> para envío gratis
        </span>
        <span class="font-semibold text-carbon">
          {{ quote.qualifiesFree ? 'Bs. 0,00' : quote.feeBs }}
        </span>
      </div>

      <div class="w-full h-2 rounded-full bg-arena overflow-hidden">
        <div
          class="h-full rounded-full bg-amber-400 transition-all duration-300"
          :style="{ width: `${quote.progressPct}%` }"
        />
      </div>
    </div>
  </section>
</template>