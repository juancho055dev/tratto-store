<script setup>
import { ref, onMounted, onUnmounted } from 'vue'

const deferredPrompt = ref(null)
const showBanner = ref(false)
const platformMode = ref('chromium') // 'chromium' | 'ios' | 'unsupported'
const statusMsg = ref('')

function syncPromptFromWindow() {
  if (window.__trattoInstallPrompt) {
    deferredPrompt.value = window.__trattoInstallPrompt
    platformMode.value = 'chromium'
    showBanner.value = true
  }
}

function handleBeforeInstallPrompt(e) {
  e.preventDefault()
  window.__trattoInstallPrompt = e
  deferredPrompt.value = e
  platformMode.value = 'chromium'
  showBanner.value = true
}

function handleAppInstalled() {
  showBanner.value = false
  deferredPrompt.value = null
  window.__trattoInstallPrompt = null
}

async function installApp() {
  statusMsg.value = ''
  const promptEvent = deferredPrompt.value || window.__trattoInstallPrompt

  if (!promptEvent) {
    statusMsg.value = 'Si no abre el cuadro directo, usa el menú (⋮) > Instalar app.'
    return
  }

  await promptEvent.prompt()
  const { outcome } = await promptEvent.userChoice

  if (outcome === 'accepted') {
    showBanner.value = false
    deferredPrompt.value = null
    window.__trattoInstallPrompt = null
  }
}

function dismissBanner() {
  showBanner.value = false
  statusMsg.value = ''
}

onMounted(() => {
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true

  if (isStandalone) return

  const ua = window.navigator.userAgent.toLowerCase()

  if (/iphone|ipad|ipod/.test(ua)) {
    platformMode.value = 'ios'
    showBanner.value = true
    return
  }

  if (ua.includes('firefox') && !ua.includes('android')) {
    platformMode.value = 'unsupported'
    showBanner.value = true
    return
  }

  platformMode.value = 'chromium'
  showBanner.value = true
  syncPromptFromWindow()

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
  window.addEventListener('tratto-pwa-ready', syncPromptFromWindow)
  window.addEventListener('appinstalled', handleAppInstalled)
})

onUnmounted(() => {
  window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
  window.removeEventListener('tratto-pwa-ready', syncPromptFromWindow)
  window.removeEventListener('appinstalled', handleAppInstalled)
})
</script>

<template>
  <div
    v-if="showBanner"
    class="fixed bottom-4 left-4 right-4 z-[9999] pointer-events-auto max-w-md mx-auto bg-carbon text-arena rounded-2xl p-4 shadow-2xl border border-arena/20 flex items-center justify-between gap-3"
  >
    <div class="flex items-center gap-3 min-w-0">
      <img
        src="/pwa-192x192.png"
        alt="TRATTO"
        class="w-10 h-10 rounded-xl object-cover shrink-0 border border-arena/20"
      />

      <div class="min-w-0">
        <p class="text-xs font-semibold tracking-wide text-arena">
          Instala la app de TRATTO
        </p>

        <p v-if="platformMode === 'ios'" class="text-[11px] text-arena/85 leading-tight mt-0.5">
          Toca <span class="font-semibold text-white">Compartir</span> y luego <span class="font-semibold text-white">"Agregar a inicio"</span>.
        </p>

        <p v-else-if="platformMode === 'unsupported'" class="text-[11px] text-arena/85 leading-tight mt-0.5">
          Ábrela desde <span class="font-semibold text-white">Chrome, Edge</span> o tu teléfono para instalarla.
        </p>

        <p v-else-if="statusMsg" class="text-[11px] text-arena/90 leading-tight mt-0.5">
          {{ statusMsg }}
        </p>

        <p v-else class="text-[11px] text-arena/75 truncate">
          Acceso rápido y catálogo directo en tu inicio.
        </p>
      </div>
    </div>

    <div class="flex items-center gap-2 shrink-0">
      <button
        v-if="platformMode === 'chromium'"
        type="button"
        @click.stop="installApp"
        class="px-3.5 py-1.5 rounded-xl bg-arena text-carbon text-xs font-semibold hover:opacity-90 active:scale-95 transition cursor-pointer"
      >
        Instalar
      </button>

      <button
        type="button"
        @click.stop="dismissBanner"
        aria-label="Cerrar banner"
        class="w-8 h-8 rounded-full flex items-center justify-center text-arena/70 hover:text-arena hover:bg-white/10 transition cursor-pointer text-sm"
      >
        ✕
      </button>
    </div>
  </div>
</template>