<script setup>
const { apiFetch } = useAuth()
const route = useRoute()

const email = ref('')
const token = ref(route.query.token ? String(route.query.token) : '')
const newPassword = ref('')
const message = ref('')
const errorMessage = ref('')
const loading = ref(false)

async function handleRequestReset() {
  loading.value = true
  errorMessage.value = ''
  message.value = ''

  try {
    const res = await apiFetch('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: email.value }),
    })
    message.value = res.message
    if (res.resetToken) {
      token.value = res.resetToken
    }
  } catch (err) {
    errorMessage.value = err.message
  } finally {
    loading.value = false
  }
}

async function handleResetPassword() {
  loading.value = true
  errorMessage.value = ''
  message.value = ''

  try {
    const res = await apiFetch('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        token: token.value,
        password: newPassword.value,
      }),
    })
    message.value = res.message
  } catch (err) {
    errorMessage.value = err.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section class="page auth-page">
    <div class="card form-grid">
      <h1>Recuperación de Contraseña</h1>

      <p v-if="errorMessage" class="error-msg">{{ errorMessage }}</p>
      <p v-if="message" class="success-msg">{{ message }}</p>

      <form class="form-grid" @submit.prevent="handleRequestReset">
        <h3>1. Solicitar enlace de recuperación</h3>
        <div class="field">
          <label>Tu correo electrónico</label>
          <input v-model="email" type="email" required class="input" />
        </div>
        <button type="submit" class="btn" :disabled="loading">
          Enviar correo de recuperación
        </button>
      </form>

      <hr />

      <form class="form-grid" @submit.prevent="handleResetPassword">
        <h3>2. Restablecer contraseña con token</h3>
        <div class="field">
          <label>Token recibido por correo</label>
          <input v-model="token" type="text" required class="input" />
        </div>
        <div class="field">
          <label>Nueva contraseña (mínimo 8 caracteres)</label>
          <input v-model="newPassword" type="password" minlength="8" required class="input" />
        </div>
        <button type="submit" class="btn" :disabled="loading">
          Actualizar Contraseña
        </button>
      </form>
    </div>
  </section>
</template>

<style scoped>
.auth-page {
  max-width: 500px;
}
</style>
