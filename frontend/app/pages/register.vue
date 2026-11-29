<script setup>
const { apiFetch, saveSession } = useAuth()
const router = useRouter()

const form = reactive({
  name: '',
  email: '',
  password: '',
  role: 'Attendee',
})

const loading = ref(false)
const errorMessage = ref('')

async function handleRegister() {
  loading.value = true
  errorMessage.value = ''

  try {
    const data = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify(form),
    })
    saveSession(data)
    router.push('/')
  } catch (err) {
    errorMessage.value = err.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section class="page auth-page">
    <div class="card">
      <h1>Crear Cuenta en EventHub</h1>

      <p v-if="errorMessage" class="error-msg">{{ errorMessage }}</p>

      <form class="form-grid" @submit.prevent="handleRegister">
        <div class="field">
          <label>Nombre completo</label>
          <input v-model="form.name" type="text" required class="input" />
        </div>

        <div class="field">
          <label>Correo electrónico</label>
          <input v-model="form.email" type="email" required class="input" />
        </div>

        <div class="field">
          <label>Contraseña (mínimo 8 caracteres)</label>
          <input v-model="form.password" type="password" minlength="8" required class="input" />
        </div>

        <div class="field">
          <label>Tipo de cuenta</label>
          <select v-model="form.role" class="select">
            <option value="Attendee">Asistente (Reservar eventos)</option>
            <option value="Organizer">Organizador (Crear y administrar eventos)</option>
          </select>
        </div>

        <button type="submit" class="btn" :disabled="loading">
          {{ loading ? 'Registrando...' : 'Registrarse' }}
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
