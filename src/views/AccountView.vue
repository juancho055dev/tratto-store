<script setup>
import { ref, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../composables/useAuth'

const router = useRouter()
const { user, loadingAuth, isAdmin, checkUser, login, register, logout } = useAuth()

const mode = ref('login') // 'login' | 'register'
const fullName = ref('')
const email = ref('')
const password = ref('')
const submitting = ref(false)
const errorMsg = ref('')
const successMsg = ref('')

const orders = ref([])
const loadingOrders = ref(false)

function switchMode(nextMode) {
  mode.value = nextMode
  errorMsg.value = ''
  successMsg.value = ''
}

async function fetchOrders() {
  if (!user.value) {
    orders.value = []
    return
  }
  loadingOrders.value = true
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('user_id', user.value.id)
    .order('created_at', { ascending: false })

  if (!error) {
    orders.value = data || []
  }
  loadingOrders.value = false
}

async function handleSubmit() {
  errorMsg.value = ''
  successMsg.value = ''
  submitting.value = true

  try {
    if (mode.value === 'login') {
      const { error } = await login(email.value.trim(), password.value)
      if (error) throw error
      password.value = ''
    } else {
      const { data, error } = await register(
        email.value.trim(),
        password.value,
        fullName.value.trim()
      )
      if (error) throw error

      if (!data.session) {
        successMsg.value = 'Listo. Revisa tu correo para confirmar y luego inicia sesión.'
        switchMode('login')
      }
      password.value = ''
    }
  } catch (err) {
    errorMsg.value = err.message || 'No se pudo completar la acción.'
  } finally {
    submitting.value = false
  }
}

async function handleLogout() {
  await logout()
  orders.value = []
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleDateString('es-VE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })
}

onMounted(async () => {
  await checkUser()
  if (user.value) {
    await fetchOrders()
  }
})

watch(user, (newUser) => {
  if (newUser) {
    fetchOrders()
  } else {
    orders.value = []
  }
})
</script>

<template>
  <section class="tratto-account">
    <div v-if="loadingAuth" class="tratto-state">Cargando cuenta...</div>

    <!-- SIN SESIÓN: LOGIN / REGISTRO ESTILO TRATTO -->
    <div v-else-if="!user" class="tratto-card">
      <div class="tratto-head">
        <span class="tratto-kicker">TRATTO STORE</span>
        <h1>{{ mode === 'login' ? 'Tu cuenta' : 'Crear cuenta' }}</h1>
        <p>
          {{
            mode === 'login'
              ? 'Accede para revisar tus pedidos y seguimiento.'
              : 'Regístrate para guardar tu historial de compras.'
          }}
        </p>
      </div>

      <div class="tratto-tabs" role="tablist">
        <button
          type="button"
          class="tratto-tab"
          :class="{ active: mode === 'login' }"
          @click="switchMode('login')"
        >
          Iniciar sesión
        </button>
        <button
          type="button"
          class="tratto-tab"
          :class="{ active: mode === 'register' }"
          @click="switchMode('register')"
        >
          Registrarse
        </button>
      </div>

      <form class="tratto-form" @submit.prevent="handleSubmit">
        <label v-if="mode === 'register'" class="tratto-field">
          <span>Nombre completo</span>
          <input
            v-model="fullName"
            type="text"
            required
            autocomplete="name"
            placeholder="Ej. Juan Bello"
          />
        </label>

        <label class="tratto-field">
          <span>Correo electrónico</span>
          <input
            v-model="email"
            type="email"
            required
            autocomplete="email"
            placeholder="correo@ejemplo.com"
          />
        </label>

        <label class="tratto-field">
          <span>Contraseña</span>
          <input
            v-model="password"
            type="password"
            required
            minlength="6"
            :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
            placeholder="Mínimo 6 caracteres"
          />
        </label>

        <p v-if="errorMsg" class="tratto-msg error">{{ errorMsg }}</p>
        <p v-if="successMsg" class="tratto-msg ok">{{ successMsg }}</p>

        <button type="submit" class="tratto-btn primary" :disabled="submitting">
          {{
            submitting
              ? 'Procesando...'
              : mode === 'login'
                ? 'Entrar'
                : 'Crear cuenta'
          }}
        </button>
      </form>
    </div>

    <!-- CON SESIÓN: PERFIL + PEDIDOS -->
    <div v-else class="tratto-stack">
      <div class="tratto-card profile-row">
        <div>
          <p class="profile-name">{{ user.user_metadata?.full_name || 'Cliente' }}</p>
          <p class="profile-email">{{ user.email }}</p>
          <span v-if="isAdmin" class="tratto-badge">Admin</span>
        </div>
        <button type="button" class="tratto-btn ghost" @click="handleLogout">
          Cerrar sesión
        </button>
      </div>

      <button
        v-if="isAdmin"
        type="button"
        class="tratto-btn primary"
        @click="router.push('/admin')"
      >
        Ir al panel Admin
      </button>

      <div class="tratto-section">
        <div class="section-head">
          <h2>Mis pedidos</h2>
          <span>{{ orders.length }}</span>
        </div>

        <div v-if="loadingOrders" class="tratto-state">Cargando pedidos...</div>

        <div v-else-if="orders.length === 0" class="tratto-card empty">
          Aún no tienes pedidos asociados a esta cuenta.
        </div>

        <div v-else class="order-list">
          <button
            v-for="order in orders"
            :key="order.id"
            type="button"
            class="tratto-card order-item"
            @click="router.push(`/pedido/${order.id}`)"
          >
            <div class="order-top">
              <strong>#{{ String(order.id).slice(0, 8) }}</strong>
              <span class="order-status">{{ order.status }}</span>
            </div>
            <div class="order-bottom">
              <span>{{ formatDate(order.created_at) }}</span>
              <strong v-if="order.total != null">${{ Number(order.total).toFixed(2) }}</strong>
            </div>
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tratto-account {
  max-width: 440px;
  margin: 0 auto;
  padding: 24px 16px 48px;
}

.tratto-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.tratto-card {
  background: #fff;
  border: 1px solid #e6e6e6;
  border-radius: 18px;
  padding: 22px;
}

.tratto-head {
  margin-bottom: 18px;
}

.tratto-kicker {
  display: block;
  font-size: 11px;
  letter-spacing: 0.14em;
  color: #737373;
  margin-bottom: 6px;
}

.tratto-head h1 {
  margin: 0 0 6px;
  font-size: 22px;
  font-weight: 600;
  color: #111;
}

.tratto-head p {
  margin: 0;
  font-size: 13px;
  color: #666;
  line-height: 1.45;
}

.tratto-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding: 4px;
  border-radius: 12px;
  background: #f3f3f3;
  margin-bottom: 18px;
}

.tratto-tab {
  border: 0;
  background: transparent;
  padding: 9px 10px;
  border-radius: 9px;
  font-size: 13px;
  font-weight: 500;
  color: #666;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}

.tratto-tab.active {
  background: #111;
  color: #fff;
}

.tratto-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.tratto-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tratto-field span {
  font-size: 12px;
  font-weight: 500;
  color: #333;
}

.tratto-field input {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid #dcdcdc;
  border-radius: 12px;
  padding: 11px 13px;
  font-size: 14px;
  color: #111;
  background: #fafafa;
  outline: none;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.tratto-field input:focus {
  border-color: #111;
  background: #fff;
}

.tratto-btn {
  border-radius: 12px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: opacity 0.15s ease, border-color 0.15s ease;
}

.tratto-btn.primary {
  width: 100%;
  border: 0;
  background: #111;
  color: #fff;
  padding: 12px 16px;
}

.tratto-btn.primary:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.tratto-btn.ghost {
  border: 1px solid #e0e0e0;
  background: #fff;
  color: #111;
  padding: 8px 12px;
  font-size: 12px;
  white-space: nowrap;
}

.tratto-btn.ghost:hover {
  border-color: #111;
}

.tratto-msg {
  margin: 0;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 12px;
}

.tratto-msg.error {
  background: #fef2f2;
  color: #b91c1c;
  border: 1px solid #fecaca;
}

.tratto-msg.ok {
  background: #f0fdf4;
  color: #15803d;
  border: 1px solid #bbf7d0;
}

.profile-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.profile-name {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #111;
}

.profile-email {
  margin: 2px 0 0;
  font-size: 12px;
  color: #666;
}

.tratto-badge {
  display: inline-block;
  margin-top: 6px;
  padding: 2px 8px;
  border-radius: 999px;
  background: #111;
  color: #fff;
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.section-head h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #111;
}

.section-head span {
  font-size: 12px;
  color: #737373;
}

.order-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.order-item {
  width: 100%;
  text-align: left;
  padding: 15px 18px;
  cursor: pointer;
}

.order-item:hover {
  border-color: #111;
}

.order-top,
.order-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.order-top {
  margin-bottom: 6px;
  font-size: 14px;
}

.order-status {
  font-size: 11px;
  padding: 3px 9px;
  border-radius: 999px;
  background: #f3f3f3;
  color: #333;
}

.order-bottom {
  font-size: 12px;
  color: #666;
}

.order-bottom strong {
  color: #111;
  font-weight: 600;
}

.tratto-state,
.tratto-card.empty {
  text-align: center;
  font-size: 13px;
  color: #666;
}
</style>