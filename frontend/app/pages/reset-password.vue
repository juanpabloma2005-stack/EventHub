<script setup>
const { apiFetch } = useAuth()
const route = useRoute()

const token = ref(route.query.token ? String(route.query.token) : '')
const password = ref('')
const message = ref('')
const errorMessage = ref('')
const loading = ref(false)

async function handleReset() {
  loading.value = true
  errorMessage.value = ''
  message.value = ''

  try {
    const res = await apiFetch('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        token: token.value,
        password: password.value,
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
      <h1>Restablecer Contraseña</h1>
      <p v-if="errorMessage" class="error-msg">{{ errorMessage }}</p>
      <p v-if="message" class="success-msg">{{ message }}</p>

      <form class="form-grid" @submit.prevent="handleReset">
        <div class="field">
          <label>Token de recuperación</label>
          <input v-model="token" type="text" required class="input" />
        </div>
        <div class="field">
          <label>Nueva contraseña</label>
          <input v-model="password" type="password" minlength="8" required class="input" />
        </div>
        <button type="submit" class="btn" :disabled="loading">
          Guardar Nueva Contraseña
        </button>
      </form>
      <NuxtLink to="/login">Ir a Iniciar Sesión</NuxtLink>
    </div>
  </section>
</template>

<style scoped>
.auth-page {
  max-width: 480px;
}
</style>
