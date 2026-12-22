<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import Navbar from './components/Navbar.vue'
import BottomNav from './components/BottonNav.vue'
import AccountModal from './components/AccountModal.vue'
import PwaInstallerBanner from './components/pwaInstallerBanner.vue'

const router = useRouter()
const showAccountModal = ref(false)

function goToAdmin() {
  router.push('/admin')
}
</script>

<template>
  <div class="min-h-screen bg-fondo pb-28">
    <Navbar @open-account="showAccountModal = true" />

    <main>
      <RouterView />
    </main>

    <AccountModal
      v-if="showAccountModal"
      @close="showAccountModal = false"
      @open-admin="goToAdmin"
    />

    <BottomNav />
    <PwaInstallerBanner />
  </div>
</template>