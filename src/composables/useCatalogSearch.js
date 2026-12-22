import { ref, computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { useDebounceFn } from '@vueuse/core'
import { supabase } from '../lib/supabase'

export function useCatalogSearch() {
  const rawInput = ref('')
  const debouncedTerm = ref('')
  const selectedCategoryId = ref(null)

  const updateDebouncedSearch = useDebounceFn((val) => {
    debouncedTerm.value = val.trim().toLowerCase()
  }, 300)

  function onSearchInput(val) {
    rawInput.value = val
    updateDebouncedSearch(val)
  }

  function selectCategory(categoryId) {
    selectedCategoryId.value =
      selectedCategoryId.value === categoryId ? null : categoryId
  }

  function clearFilters() {
    rawInput.value = ''
    debouncedTerm.value = ''
    selectedCategoryId.value = null
  }

  // 1. Consulta cacheada de categorías reales desde Supabase
  const { data: categories } = useQuery({
    queryKey: ['categories'],
    staleTime: 1000 * 60 * 10,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('categories')
        .select('id, name')
        .order('name', { ascending: true })

      if (error) throw error
      return data || []
    }
  })

  // 2. Consulta cacheada de productos filtrados por texto + categoría
  const {
    data: products,
    isLoading,
    isFetching
  } = useQuery({
    queryKey: computed(() => [
      'products',
      { term: debouncedTerm.value, categoryId: selectedCategoryId.value }
    ]),
    placeholderData: (previousData) => previousData,
    queryFn: async () => {
      let query = supabase
        .from('products')
        .select('id, name, description, base_price, discount_price, images, category_id, categories(name)')
        .eq('is_active', true)
        .order('create_at', { ascending: false })
        .limit(30)

      if (selectedCategoryId.value) {
        query = query.eq('category_id', selectedCategoryId.value)
      }

      if (debouncedTerm.value) {
        const term = debouncedTerm.value
        query = query.or(`name.ilike.%${term}%,description.ilike.%${term}%`)
      }

      const { data, error } = await query
      if (error) throw error
      return data || []
    }
  })

  return {
    rawInput,
    selectedCategoryId,
    categories: computed(() => categories.value || []),
    products: computed(() => products.value || []),
    isLoading,
    isFetching,
    onSearchInput,
    selectCategory,
    clearFilters
  }
}