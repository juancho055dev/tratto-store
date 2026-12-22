<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../composables/useAuth'
import { useExchangeRate } from '../composables/useExchangeRate'

const router = useRouter()
const { isAdmin, checkUser } = useAuth()
const { bcvRate, updateRate, formatBs, loading: rateLoading } = useExchangeRate()

// Estado de Tasa BCV
const newRate = ref(bcvRate.value)
const rateMessage = ref('')

// Listas cargadas de Supabase
const categories = ref([])
const products = ref([])

// Formulario de Nuevo Producto (ajustado a tus columnas reales)
const name = ref('')
const categoryId = ref('')
const description = ref('')
const basePrice = ref('')
const discountPrice = ref(0)
const isActive = ref(true)
const imageFile = ref(null)
const imagePreview = ref('')

const savingProduct = ref(false)
const productMessage = ref('')
const isError = ref(false)

// 1. Guardia de seguridad y carga inicial
onMounted(async () => {
  await checkUser()
  if (!isAdmin.value) {
    router.push('/')
    return
  }

  newRate.value = bcvRate.value
  await fetchCategories()
  await fetchProducts()
})

async function fetchCategories() {
  const { data } = await supabase.from('categories').select('id, name').order('name')
  if (data) {
    categories.value = data
    if (data.length > 0) categoryId.value = data[0].id
  }
}

async function fetchProducts() {
  const { data } = await supabase
    .from('products')
    .select('*, categories(name)')
    .order('create_at', { ascending: false })
  if (data) products.value = data
}

// Convierte "Aura Active Top" -> "aura-active-top" para tu columna slug
function makeSlug(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

// Captura la imagen seleccionada y muestra vista previa
function handleFileChange(event) {
  const file = event.target.files[0]
  if (!file) return
  imageFile.value = file
  imagePreview.value = URL.createObjectURL(file)
}

// Actualizar Tasa BCV
async function handleUpdateRate() {
  rateMessage.value = ''
  const { error } = await updateRate(newRate.value)
  rateMessage.value = error ? `Error: ${error.message || error}` : '¡Tasa BCV actualizada!'
}

// Guardar Nuevo Producto
async function handleCreateProduct() {
  savingProduct.value = true
  productMessage.value = ''
  isError.value = false

  try {
    let publicImageUrl = ''

    // Paso A: Subir la foto al bucket 'product-images' si eligieron archivo
    if (imageFile.value) {
      const fileExt = imageFile.value.name.split('.').pop()
      const fileName = `${Date.now()}-${makeSlug(name.value)}.${fileExt}`

      const { error: uploadError } = await supabase.storage
        .from('product-images')
        .upload(fileName, imageFile.value)

      if (uploadError) throw uploadError

      const { data: urlData } = supabase.storage
        .from('product-images')
        .getPublicUrl(fileName)

      publicImageUrl = urlData.publicUrl
    }

    // Paso B: Insertar el producto en tu tabla 'products'
    const { error: insertError } = await supabase.from('products').insert({
      category_id: categoryId.value || null,
      name: name.value,
      slug: makeSlug(name.value),
      description: description.value,
      base_price: Number(basePrice.value),
      discount_price: Number(discountPrice.value || 0),
      images: publicImageUrl,
      is_active: isActive.value
    })

    if (insertError) throw insertError

    // Limpiar formulario y refrescar lista
    name.value = ''
    description.value = ''
    basePrice.value = ''
    discountPrice.value = 0
    imageFile.value = null
    imagePreview.value = ''
    productMessage.value = '¡Producto publicado en TRATTO!'
    await fetchProducts()
  } catch (err) {
    isError.value = true
    productMessage.value = `Error: ${err.message}`
  } finally {
    savingProduct.value = false
  }
}

// Activar / Pausar producto rápidamente
async function toggleActive(product) {
  const { error } = await supabase
    .from('products')
    .update({ is_active: !product.is_active })
    .eq('id', product.id)

  if (!error) {
    product.is_active = !product.is_active
  }
}
</script>

<template>
  <div class="max-w-4xl mx-auto px-4 py-6 space-y-6 text-carbon">
    <!-- Encabezado -->
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-xl font-semibold">Panel Administrativo · TRATTO</h1>
        <p class="text-xs text-carbon/60">Gestión de tasa BCV e inventario</p>
      </div>
      <RouterLink
        to="/"
        class="px-3 py-1.5 rounded-full bg-white border border-carbon/15 text-xs hover:bg-carbon hover:text-arena transition"
      >
        ← Volver a la tienda
      </RouterLink>
    </div>

    <!-- BLOQUE 1: CONTROL DE TASA BCV -->
    <section class="bg-arena rounded-2xl p-5 border border-carbon/10">
      <h2 class="text-sm font-semibold mb-3">Tasa del día (BCV)</h2>
      <form @submit.prevent="handleUpdateRate" class="flex flex-wrap items-center gap-3">
        <input
          v-model="newRate"
          type="number"
          step="0.01"
          required
          class="w-40 px-3 py-2 rounded-xl bg-white border border-carbon/15 text-sm focus:outline-none focus:border-carbon"
        />
        <button
          type="submit"
          :disabled="rateLoading"
          class="px-5 py-2 rounded-xl bg-carbon text-arena text-xs font-medium cursor-pointer hover:opacity-90 disabled:opacity-50"
        >
          {{ rateLoading ? 'Guardando...' : 'Actualizar Tasa' }}
        </button>
        <span v-if="rateMessage" class="text-xs font-medium text-oliva">{{ rateMessage }}</span>
      </form>
    </section>

    <!-- BLOQUE 2: AGREGAR NUEVO PRODUCTO -->
    <section class="bg-arena rounded-2xl p-5 border border-carbon/10">
      <h2 class="text-sm font-semibold mb-4">Agregar nuevo producto</h2>

      <form @submit.prevent="handleCreateProduct" class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-medium mb-1">Nombre del producto</label>
          <input
            v-model="name"
            type="text"
            placeholder="Ej. Conjunto Aura Active"
            required
            class="w-full px-3 py-2 rounded-xl bg-white border border-carbon/15 text-sm focus:outline-none focus:border-carbon"
          />
        </div>

        <div>
          <label class="block text-xs font-medium mb-1">Categoría</label>
          <select
            v-model="categoryId"
            class="w-full px-3 py-2 rounded-xl bg-white border border-carbon/15 text-sm focus:outline-none focus:border-carbon"
          >
            <option v-for="cat in categories" :key="cat.id" :value="cat.id">
              {{ cat.name }}
            </option>
          </select>
        </div>

        <div>
          <label class="block text-xs font-medium mb-1">Precio Base (USD $)</label>
          <input
            v-model="basePrice"
            type="number"
            step="0.01"
            placeholder="40.00"
            required
            class="w-full px-3 py-2 rounded-xl bg-white border border-carbon/15 text-sm focus:outline-none focus:border-carbon"
          />
        </div>

        <div>
          <label class="block text-xs font-medium mb-1">Precio Descuento (USD $ - opcional)</label>
          <input
            v-model="discountPrice"
            type="number"
            step="0.01"
            placeholder="0"
            class="w-full px-3 py-2 rounded-xl bg-white border border-carbon/15 text-sm focus:outline-none focus:border-carbon"
          />
        </div>

        <div class="md:col-span-2">
          <label class="block text-xs font-medium mb-1">Descripción</label>
          <textarea
            v-model="description"
            rows="2"
            placeholder="Detalles de tela, corte, uso..."
            class="w-full px-3 py-2 rounded-xl bg-white border border-carbon/15 text-sm focus:outline-none focus:border-carbon"
          ></textarea>
        </div>

        <div class="md:col-span-2 flex flex-wrap items-center gap-4">
          <div class="flex-1">
            <label class="block text-xs font-medium mb-1">Foto del producto</label>
            <input
              type="file"
              accept="image/*"
              @change="handleFileChange"
              class="text-xs file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-carbon file:text-arena file:cursor-pointer"
            />
          </div>

          <img
            v-if="imagePreview"
            :src="imagePreview"
            alt="Vista previa"
            class="w-16 h-16 object-cover rounded-xl border border-carbon/15"
          />
        </div>

        <div class="md:col-span-2 flex items-center justify-between pt-2">
          <label class="flex items-center gap-2 text-xs cursor-pointer">
            <input v-model="isActive" type="checkbox" class="rounded" />
            Visible en tienda inmediatamente
          </label>

          <button
            type="submit"
            :disabled="savingProduct"
            class="px-6 py-2.5 rounded-xl bg-carbon text-arena text-xs font-medium tracking-wide hover:opacity-90 cursor-pointer disabled:opacity-50"
          >
            {{ savingProduct ? 'Subiendo...' : 'Publicar Producto' }}
          </button>
        </div>

        <p
          v-if="productMessage"
          :class="isError ? 'text-terracota' : 'text-oliva'"
          class="md:col-span-2 text-xs font-medium"
        >
          {{ productMessage }}
        </p>
      </form>
    </section>

    <!-- BLOQUE 3: INVENTARIO ACTUAL -->
    <section class="bg-arena rounded-2xl p-5 border border-carbon/10">
      <h2 class="text-sm font-semibold mb-4">Productos cargados ({{ products.length }})</h2>

      <div v-if="products.length === 0" class="text-xs text-carbon/60">
        Aún no hay productos cargados.
      </div>

      <div v-else class="divide-y divide-carbon/10">
        <div
          v-for="item in products"
          :key="item.id"
          class="py-3 flex items-center justify-between gap-3"
        >
          <div class="flex items-center gap-3">
            <img
              v-if="item.images"
              :src="item.images"
              :alt="item.name"
              class="w-12 h-12 rounded-xl object-cover bg-white border border-carbon/10"
            />
            <div>
              <p class="text-sm font-medium">{{ item.name }}</p>
              <p class="text-xs text-carbon/60">
                ${{ Number(item.base_price).toFixed(2) }} · {{ formatBs(item.base_price) }}
              </p>
            </div>
          </div>

          <button
            @click="toggleActive(item)"
            :class="item.is_active ? 'bg-oliva/15 text-oliva' : 'bg-carbon/10 text-carbon/60'"
            class="px-3 py-1 rounded-full text-xs font-medium cursor-pointer"
          >
            {{ item.is_active ? 'Activo' : 'Oculto' }}
          </button>
        </div>
      </div>
    </section>
  </div>
</template>