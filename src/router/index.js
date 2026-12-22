import { createRouter, createWebHistory } from 'vue-router'
import HomeViews from '../views/HomeViews.vue'
import { supabase } from '../lib/supabase'

const routes = [
  {
    path: '/',
    name: 'home',
    component: HomeViews
  },
  {
    path: '/catalogo',
    name: 'catalogo',
    component: () => import('../views/CatalogView.vue')
  },
  {
    path: '/carrito',
    name: 'carrito',
    component: () => import('../views/CartView.vue')
  },
  {
    path: '/admin/pedidos',
    name: 'admin-orders',
    component: () => import('../views/AdminOrdersView.vue'),
    meta: { requiresAdmin: true }
  },
  {
  path: '/cuenta',
  name: 'cuenta',
  component: () => import('../views/AccountView.vue')
},
{
  path: '/pedido/:id',
  name: 'pedido-seguimiento',
  component: () => import('../views/OrderTrackingView.vue')
},
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach(async (to) => {
  if (!to.meta.requiresAdmin) return true

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return '/'

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (profile?.role === 'admin') {
    return true
  }

  return '/'
})

export default router