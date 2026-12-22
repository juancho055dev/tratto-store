import { ref, computed, watch } from 'vue'

const STORAGE_KEY = 'tratto_cart_v1'

// Estado GLOBAL compartido (FUERA de la función)
const items = ref(loadFromStorage())

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    return parsed.map((item) => ({
      ...item,
      price: Number.isFinite(Number(item.price)) ? Number(item.price) : 0,
      quantity: Math.max(1, Number(item.quantity) || 1)
    }))
  } catch {
    return []
  }
}

watch(
  items,
  (val) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(val))
    } catch (e) {
      console.error('Error guardando carrito:', e)
    }
  },
  { deep: true }
)

export function useCart() {
  const totalCount = computed(() =>
    items.value.reduce((acc, item) => acc + (Number(item.quantity) || 0), 0)
  )

  const subtotalUsd = computed(() =>
    items.value.reduce(
      (acc, item) => acc + (Number(item.price) || 0) * (Number(item.quantity) || 0),
      0
    )
  )

  function addItem(product, quantity = 1, variant = 'default') {
    const price =
      Number(product.discount_price) > 0
        ? Number(product.discount_price)
        : Number(product.base_price) || 0

    const key = `${product.id}__${variant}`
    const existing = items.value.find((i) => i.key === key)

    if (existing) {
      existing.quantity += quantity
    } else {
      const img = Array.isArray(product.images)
        ? product.images[0] || ''
        : product.images || ''

      items.value.push({
        key,
        id: product.id,
        name: product.name,
        price,
        quantity,
        variant,
        image: img
      })
    }
  }

  function updateQuantity(key, delta) {
    const item = items.value.find((i) => i.key === key)
    if (!item) return
    item.quantity += delta
    if (item.quantity <= 0) {
      removeItem(key)
    }
  }

  function removeItem(key) {
    items.value = items.value.filter((i) => i.key !== key)
  }

  function clearCart() {
    items.value = []
  }

  return {
    items,
    totalCount,
    subtotalUsd,
    addItem,
    updateQuantity,
    removeItem,
    clearCart
  }
}

function resolvePrice(product) {
  const candidates = [
    product?.discount_price,
    product?.price,
    product?.base_price
  ]
  for (const raw of candidates) {
    const n = Number(raw)
    if (Number.isFinite(n) && n > 0) return n
  }
  return 0
}