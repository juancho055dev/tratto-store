import { ref, computed } from 'vue'
import { supabase } from '../lib/supabase'

const user = ref(null)
const loadingAuth = ref(true)
let listenerReady = false

const isAdmin = computed(() => {
  return user.value?.app_metadata?.role === 'admin'
})

export function useAuth() {
  if (!listenerReady) {
    listenerReady = true
    supabase.auth.onAuthStateChange((_event, session) => {
      user.value = session?.user || null
      loadingAuth.value = false
    })
  }

  async function checkUser() {
    const { data } = await supabase.auth.getUser()
    user.value = data.user || null
    loadingAuth.value = false
  }

  async function login(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (!error) {
      user.value = data.user
    }
    return { data, error }
  }

  async function register(email, password, fullName) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName }
      }
    })
    if (!error && data.session) {
      user.value = data.user
    }
    return { data, error }
  }

  async function logout() {
    await supabase.auth.signOut()
    user.value = null
  }

  return {
    user,
    loadingAuth,
    isAdmin,
    checkUser,
    login,
    register,
    logout
  }
}