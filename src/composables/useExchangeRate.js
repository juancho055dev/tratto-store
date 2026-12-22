import { ref } from "vue";
import { supabase } from "../lib/supabase";

const bcvRate = ref(48.35)
const loading = ref(false)

export function useExchangeRate() {
  async function fetchRate() {
    loading.value = true
    const { data, error } = await supabase
      .from('store_config')
      .select('bcv_rate')
      .eq('id', 1)
      .single()

    if (!error && data) {
      bcvRate.value = Number(data.bcv_rate)
    }
    loading.value = false
  }

  async function updateRate(newRate) {
    const parsed = Number(newRate)
    if (!parsed || parsed <= 0) return { error: 'Tasa inválida' }

    loading.value = true
    const { error } = await supabase
      .from('store_config')
      .update({ bcv_rate: parsed, updated_at: new Date().toISOString() })
      .eq('id', 1)

    if (!error) {
      bcvRate.value = parsed
    }
    loading.value = false
    return { error }
  }

  function toBs(usdAmount) {
    return Number((Number(usdAmount) * bcvRate.value).toFixed(2))
  }

  function formatBs(usdAmount) {
    const amount = toBs(usdAmount)
    return `Bs. ${amount.toLocaleString('es-VE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`
  }

  return {
    bcvRate,
    loading,
    fetchRate,
    updateRate,
    toBs,
    formatBs
  }
}