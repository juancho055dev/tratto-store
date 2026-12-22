<script setup>
import { ref, onMounted } from 'vue'
import { useAuth } from '../composables/useAuth'
import { useExchangeRate } from '../composables/useExchangeRate'

const emit = defineEmits(['close', 'open-admin'])

const { user, isAdmin, checkUser, login, register, logout } = useAuth()
const { bcvRate, updateRate, loading } = useExchangeRate()

const isRegisterMode = ref(false) // false = Iniciar sesión | true = Crear cuenta
const fullName = ref('')
const email = ref('')
const password = ref('')
const newRate = ref(bcvRate.value)
const message = ref('')
const isError = ref(false)
const authLoading = ref(false)

onMounted(async () => {
  await checkUser()
  newRate.value = bcvRate.value
})

async function handleSubmit() {
  authLoading.value = true
  message.value = ''
  isError.value = false

  if (isRegisterMode.value) {
    // MODO CREAR CUENTA
    const { data, error } = await register(email.value, password.value, fullName.value)
    if (error) {
      isError.value = true
      message.value = error.message
    } else if (!data.session) {
      message.value = '¡Cuenta creada! Revisa tu correo para confirmarla.'
    }
  } else {
    // MODO INICIAR SESIÓN
    const { error } = await login(email.value, password.value)
    if (error) {
      isError.value = true
      message.value = 'Correo o contraseña incorrectos'
    } else {
      newRate.value = bcvRate.value
    }
  }

  authLoading.value = false
}

async function handleSaveRate() {
  message.value = ''
  const { error } = await updateRate(newRate.value)
  isError.value = !!error
  message.value = error ? `Error: ${error.message || error}` : '¡Tasa BCV actualizada!'
}

async function handleLogout() {
  await logout()
  fullName.value = ''
  email.value = ''
  password.value = ''
  message.value = ''
}
</script>

<template>
  <div
    @click.self="emit('close')"
    class="fixed inset-0 z-40 bg-carbon/40 backdrop-blur-xs flex items-center justify-center p-4"
  >
    <div class="bg-arena text-carbon w-full max-w-sm rounded-2xl p-6 border border-carbon/10 shadow-xl">
      <!-- Cabecera -->
      <div class="flex items-center justify-between mb-4">
        <h3 class="font-semibold text-base tracking-wide">
          {{ user ? 'Mi Cuenta' : (isRegisterMode ? 'Crear Cuenta' : 'Iniciar Sesión') }}
        </h3>
        <button
          @click="emit('close')"
          class="text-xs text-carbon/60 hover:text-carbon cursor-pointer px-2 py-1"
        >
          Cerrar ✕
        </button>
      </div>

      <!-- CASO 1: ADMINISTRADOR REAL -->
      <div v-if="user && isAdmin" class="space-y-4">
        <div class="p-3 rounded-xl bg-white border border-carbon/10">
          <p class="text-xs text-carbon/60">Sesión verificada</p>
          <p class="text-sm font-medium">{{ user.email }}</p>
        </div>

        <button
          @click="emit('open-admin'); emit('close')"
          class="w-full py-2.5 rounded-xl bg-carbon text-arena text-xs font-medium tracking-wide hover:opacity-90 transition cursor-pointer"
        >
          Abrir Panel Administrativo
        </button>

        <form @submit.prevent="handleSaveRate" class="pt-3 border-t border-carbon/10 space-y-2">
          <label class="block text-xs font-medium">Ajuste rápido Tasa BCV (Bs.)</label>
          <div class="flex gap-2">
            <input
              v-model="newRate"
              type="number"
              step="0.01"
              required
              class="w-full px-3 py-2 rounded-xl bg-white border border-carbon/15 text-sm focus:outline-none focus:border-carbon"
            />
            <button
              type="submit"
              :disabled="loading"
              class="px-4 py-2 rounded-xl bg-oliva text-white text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              Guardar
            </button>
          </div>
          <p v-if="message" :class="isError ? 'text-terracota' : 'text-oliva'" class="text-xs font-medium">
            {{ message }}
          </p>
        </form>

        <button
          @click="handleLogout"
          class="w-full pt-2 text-xs text-terracota hover:underline cursor-pointer"
        >
          Cerrar sesión
        </button>
      </div>

      <!-- CASO 2: CLIENTE NORMAL LOGUEADO -->
      <div v-else-if="user && !isAdmin" class="space-y-4">
        <div class="p-3 rounded-xl bg-white border border-carbon/10">
          <p class="text-xs text-carbon/60">Bienvenido a TRATTO</p>
          <p class="text-sm font-medium">{{ user.user_metadata?.full_name || user.email }}</p>
          <p class="text-xs text-carbon/50">{{ user.email }}</p>
        </div>

        <p class="text-xs text-carbon/70">
          Ya tienes tu cuenta activa. Aquí podrás ver tus pedidos y guardar tus datos de entrega.
        </p>

        <button
          @click="handleLogout"
          class="w-full py-2 rounded-xl border border-carbon/15 text-xs text-terracota hover:bg-white cursor-pointer"
        >
          Cerrar sesión
        </button>
      </div>

      <!-- CASO 3: INVITADO (LOGIN O REGISTRO) -->
      <div v-else class="space-y-4">
        <p class="text-xs text-carbon/70">
          {{ isRegisterMode
            ? 'Crea tu cuenta en TRATTO para agilizar tus pedidos.'
            : 'Estás navegando como Invitado. Inicia sesión para acceder a tu cuenta.' }}
        </p>

        <form @submit.prevent="handleSubmit" class="space-y-3">
          <!-- Nombre solo aparece en modo Crear Cuenta -->
          <div v-if="isRegisterMode">
            <label class="block text-xs font-medium mb-1">Nombre completo</label>
            <input
              v-model="fullName"
              type="text"
              placeholder="Ej. María Pérez"
              required
              class="w-full px-3 py-2 rounded-xl bg-white border border-carbon/15 text-sm focus:outline-none focus:border-carbon"
            />
          </div>

          <div>
            <label class="block text-xs font-medium mb-1">Correo electrónico</label>
            <input
              v-model="email"
              type="email"
              placeholder="tu@correo.com"
              required
              class="w-full px-3 py-2 rounded-xl bg-white border border-carbon/15 text-sm focus:outline-none focus:border-carbon"
            />
          </div>

          <div>
            <label class="block text-xs font-medium mb-1">Contraseña</label>
            <input
              v-model="password"
              type="password"
              placeholder="Mínimo 6 caracteres"
              minlength="6"
              required
              class="w-full px-3 py-2 rounded-xl bg-white border border-carbon/15 text-sm focus:outline-none focus:border-carbon"
            />
          </div>

          <p v-if="message" :class="isError ? 'text-terracota' : 'text-oliva'" class="text-xs font-medium">
            {{ message }}
          </p>

          <button
            type="submit"
            :disabled="authLoading"
            class="w-full py-2.5 rounded-xl bg-carbon text-arena text-xs font-medium tracking-wide hover:opacity-90 transition cursor-pointer disabled:opacity-50"
          >
            {{ authLoading ? 'Procesando...' : (isRegisterMode ? 'Registrarme' : 'Iniciar sesión') }}
          </button>
        </form>

        <!-- Interruptor para cambiar entre Login y Registro -->
        <div class="pt-3 border-t border-carbon/10 text-center">
          <button
            type="button"
            @click="isRegisterMode = !isRegisterMode; message = ''"
            class="text-xs text-carbon/70 hover:text-carbon cursor-pointer"
          >
            {{ isRegisterMode
              ? '¿Ya tienes cuenta? Inicia sesión'
              : '¿No tienes cuenta? Créala aquí' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>