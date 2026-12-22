import { ref, computed } from 'vue'
import { supabase } from '../lib/supabase'

const user = ref(null)
const favoriteIds = ref(new Set())
const cartItems = ref([])
const authModalOpen = ref(false)
const activeTab = ref('catalog') // 'catalog' | 'favorites' | 'cart' | 'orders'

export function useStore() {
  async function initAuth() {
    const { data } = await supabase.auth.getSession()
    user.value = data.session?.user ?? null
    if (user.value) await syncUserData()

    supabase.auth.onAuthStateChange(async (_event, session) => {
      user.value = session?.user ?? null
      if (user.value) {
        await syncUserData()
      } else {
        favoriteIds.value = new Set()
        cartItems.value = []
      }
    })
  }

  async function syncUserData() {
    if (!user.value) return

    const [favRes, cartRes] = await Promise.all([
      supabase.from('favorites').select('product_id').eq('user_id', user.value.id),
      supabase
        .from('cart_items')
        .select(`
          id,
          quantity,
          variant_id,
          product_variants (
            id, size, color_name, color_hex, stock, price_override,
            products ( id, name, base_price, discount_price, images )
          )
        `)
        .eq('user_id', user.value.id)
    ])

    if (!favRes.error) {
      favoriteIds.value = new Set((favRes.data || []).map(f => f.product_id))
    }
    if (!cartRes.error) {
      cartItems.value = cartRes.data || []
    }
  }

  function requireAuth() {
    if (!user.value) {
      authModalOpen.value = true
      return false
    }
    return true
  }

  async function toggleFavorite(productId) {
    if (!requireAuth()) return

    if (favoriteIds.value.has(productId)) {
      const { error } = await supabase
        .from('favorites')
        .delete()
        .eq('user_id', user.value.id)
        .eq('product_id', productId)

      if (!error) {
        const next = new Set(favoriteIds.value)
        next.delete(productId)
        favoriteIds.value = next
      }
    } else {
      const { error } = await supabase
        .from('favorites')
        .insert([{ user_id: user.value.id, product_id: productId }])

      if (!error) {
        const next = new Set(favoriteIds.value)
        next.add(productId)
        favoriteIds.value = next
      }
    }
  }

  async function addToCart(variantId, quantity = 1) {
    if (!requireAuth()) return

    const existing = cartItems.value.find(item => item.variant_id === variantId)
    if (existing) {
      const { error } = await supabase
        .from('cart_items')
        .update({ quantity: existing.quantity + quantity })
        .eq('id', existing.id)
      if (!error) await syncUserData()
    } else {
      const { error } = await supabase
        .from('cart_items')
        .insert([{ user_id: user.value.id, variant_id: variantId, quantity }])
      if (!error) await syncUserData()
    }
  }

  async function updateCartQty(cartItemId, newQty) {
    if (newQty <= 0) {
      await supabase.from('cart_items').delete().eq('id', cartItemId)
    } else {
      await supabase.from('cart_items').update({ quantity: newQty }).eq('id', cartItemId)
    }
    await syncUserData()
  }

  const cartCount = computed(() =>
    cartItems.value.reduce((acc, item) => acc + item.quantity, 0)
  )

  const cartTotal = computed(() =>
    cartItems.value.reduce((acc, item) => {
      const v = item.product_variants
      const p = v?.products
      const unit = v?.price_override ?? p?.discount_price ?? p?.base_price ?? 0
      return acc + Number(unit) * item.quantity
    }, 0)
  )

  return {
    user,
    favoriteIds,
    cartItems,
    cartCount,
    cartTotal,
    authModalOpen,
    activeTab,
    initAuth,
    syncUserData,
    toggleFavorite,
    addToCart,
    updateCartQty
  }
}