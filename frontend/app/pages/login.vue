<script setup>
const { apiFetch, saveSession } = useAuth()
const router = useRouter()
const config = useRuntimeConfig()

const form = reactive({
  email: '',
  password: '',
})

const googleBtnRef = ref(null)
const loading = ref(false)
const errorMessage = ref('')

async function handleLogin() {
  loading.value = true
  errorMessage.value = ''

  try {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: form.email,
        password: form.password,
      }),
    })
    saveSession(data)
    router.push('/')
  } catch (err) {
    errorMessage.value = err.message
  } finally {
    loading.value = false
  }
}

async function handleGoogleCredential(response) {
  if (!response?.credential) return
  loading.value = true
  errorMessage.value = ''

  try {
    const data = await apiFetch('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken: response.credential }),
    })
    saveSession(data)
    router.push('/')
  } catch (err) {
    errorMessage.value = err.message
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  const clientId = config.public.googleClientId
  if (!clientId || clientId.startsWith('your_google')) return

  const initGoogleButton = () => {
    if (!window.google?.accounts?.id || !googleBtnRef.value) return
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: handleGoogleCredential,
    })
    window.google.accounts.id.renderButton(googleBtnRef.value, {
      theme: 'outline',
      size: 'large',
      width: 320,
    })
  }

  if (window.google?.accounts?.id) {
    initGoogleButton()
  } else {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = initGoogleButton
    document.head.appendChild(script)
  }
})
</script>

<template>
  <section class="page auth-page">
    <div class="card">
      <h1>Iniciar Sesión</h1>

      <p v-if="errorMessage" class="error-msg">{{ errorMessage }}</p>

      <form class="form-grid" @submit.prevent="handleLogin">
        <div class="field">
          <label>Correo electrónico</label>
          <input v-model="form.email" type="email" required class="input" />
        </div>

        <div class="field">
          <label>Contraseña</label>
          <input v-model="form.password" type="password" required class="input" />
        </div>

        <button type="submit" class="btn" :disabled="loading">
          {{ loading ? 'Ingresando...' : 'Entrar' }}
        </button>
      </form>

      <hr class="divider" />

      <div class="google-section">
        <div ref="googleBtnRef" class="google-btn"></div>
        <p v-if="!config.public.googleClientId || config.public.googleClientId.startsWith('your_google')" class="google-hint">
          Configura <code>NUXT_PUBLIC_GOOGLE_CLIENT_ID</code> en <code>frontend/.env</code> para habilitar el botón de Google OAuth 2.0.
        </p>
      </div>

      <p class="auth-links">
        <NuxtLink to="/forgot-password">¿Olvidaste tu contraseña?</NuxtLink> ·
        <NuxtLink to="/register">Crear una cuenta</NuxtLink>
      </p>
    </div>
  </section>
</template>

<style scoped>
.auth-page {
  max-width: 480px;
}

.divider {
  margin: 1.25rem 0;
  border: none;
  border-top: 1px solid var(--v-border);
}

.google-section {
  display: grid;
  justify-items: center;
  gap: 0.5rem;
}

.google-hint {
  margin: 0;
  font-size: 0.82rem;
  color: var(--v-muted);
  text-align: center;
}

.auth-links {
  margin-top: 1rem;
  font-size: 0.9rem;
  text-align: center;
}
</style>
