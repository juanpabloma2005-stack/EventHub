<script setup>
const { apiFetch } = useAuth()
const route = useRoute()

const token = ref(route.query.token ? String(route.query.token) : '')
const message = ref('')
const errorMessage = ref('')
const loading = ref(false)

async function handleVerify() {
  if (!token.value) return
  loading.value = true
  errorMessage.value = ''
  message.value = ''

  try {
    await apiFetch('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token: token.value }),
    })
    message.value = 'Tu correo electrónico ha sido verificado correctamente.'
  } catch (err) {
    errorMessage.value = err.message
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  if (token.value) {
    handleVerify()
  }
})
</script>

<template>
  <section class="page auth-page">
    <div class="card form-grid">
      <h1>Verificación de Correo Electrónico</h1>
      <p v-if="errorMessage" class="error-msg">{{ errorMessage }}</p>
      <p v-if="message" class="success-msg">{{ message }}</p>

      <form class="form-grid" @submit.prevent="handleVerify">
        <div class="field">
          <label>Token de verificación</label>
          <input v-model="token" type="text" required class="input" />
        </div>
        <button type="submit" class="btn" :disabled="loading">
          Verificar Correo
        </button>
      </form>
    </div>
  </section>
</template>

<style scoped>
.auth-page {
  max-width: 480px;
}
</style>
