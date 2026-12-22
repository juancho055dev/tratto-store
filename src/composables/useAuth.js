import { ref, computed } from 'vue'
import { supabase } from '../lib/supabase'

const ADMIN_EMAIL = 'juanbello055@gmail.com'

const user = ref(null)

const isAdmin = computed(() => {
  return user.value?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
})

export function useAuth() {
  async function checkUser() {
    const { data } = await supabase.auth.getUser()
    user.value = data.user || null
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
    isAdmin,
    checkUser,
    login,
    register,
    logout
  }
}