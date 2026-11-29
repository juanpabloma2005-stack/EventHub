// Promesa compartida para evitar rotar el mismo refreshToken en paralelo ante múltiples 401 simultáneos.
let activeRefreshPromise = null

// Gestiona el estado reactivo de la sesión del usuario y las peticiones HTTP autenticadas a la API.
export function useAuth() {
  const user = useState('auth_user', () => null)
  const accessToken = useState('auth_access_token', () => '')
  const refreshToken = useState('auth_refresh_token', () => '')
  const initialized = useState('auth_initialized', () => false)

  const config = useRuntimeConfig()
  const apiBase = config.public.apiBase

  function saveSession(data) {
    user.value = data.user
    accessToken.value = data.accessToken
    refreshToken.value = data.refreshToken

    if (import.meta.client) {
      localStorage.setItem('eventhub_user', JSON.stringify(data.user))
      localStorage.setItem('eventhub_access_token', data.accessToken)
      localStorage.setItem('eventhub_refresh_token', data.refreshToken)
    }
  }

  function clearSession() {
    user.value = null
    accessToken.value = ''
    refreshToken.value = ''

    if (import.meta.client) {
      localStorage.removeItem('eventhub_user')
      localStorage.removeItem('eventhub_access_token')
      localStorage.removeItem('eventhub_refresh_token')
    }
  }

  function restoreSession() {
    if (initialized.value || !import.meta.client) return
    initialized.value = true

    const savedUser = localStorage.getItem('eventhub_user')
    const savedAccess = localStorage.getItem('eventhub_access_token')
    const savedRefresh = localStorage.getItem('eventhub_refresh_token')

    if (savedUser && savedAccess) {
      try {
        user.value = JSON.parse(savedUser)
        accessToken.value = savedAccess
        refreshToken.value = savedRefresh || ''

        fetch(`${apiBase}/auth/me`, {
          headers: { Authorization: `Bearer ${savedAccess}` },
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((json) => {
            if (json?.data) {
              user.value = json.data
              localStorage.setItem('eventhub_user', JSON.stringify(json.data))
            }
          })
          .catch(() => {})
      } catch {
        clearSession()
      }
    }
  }

  async function apiFetch(path, options = {}) {
    restoreSession()

    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    }

    if (accessToken.value) {
      headers.Authorization = `Bearer ${accessToken.value}`
    }

    let response = await fetch(`${apiBase}${path}`, {
      ...options,
      headers,
    })

    // Si el access token expiró y tenemos refresh token, intenta renovar la sesión evitando llamadas duplicadas.
    if (response.status === 401 && refreshToken.value && path !== '/auth/refresh' && path !== '/auth/login') {
      if (!activeRefreshPromise) {
        activeRefreshPromise = fetch(`${apiBase}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: refreshToken.value }),
        })
          .then(async (res) => {
            if (!res.ok) return null
            const json = await res.json()
            return json.data || null
          })
          .finally(() => {
            activeRefreshPromise = null
          })
      }

      const refreshedData = await activeRefreshPromise

      if (refreshedData) {
        saveSession(refreshedData)
        headers.Authorization = `Bearer ${accessToken.value}`
        response = await fetch(`${apiBase}${path}`, {
          ...options,
          headers,
        })
      } else {
        clearSession()
      }
    }

    if (response.status === 204) {
      return null
    }

    const payload = await response.json().catch(() => ({}))

    if (!response.ok) {
      throw new Error(payload.error || 'Error en la solicitud a la API')
    }

    return payload.data
  }

  async function logout() {
    try {
      if (refreshToken.value) {
        await fetch(`${apiBase}/auth/logout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: refreshToken.value }),
        })
      }
    } finally {
      clearSession()
    }
  }

  restoreSession()

  return {
    user,
    accessToken,
    refreshToken,
    saveSession,
    clearSession,
    apiFetch,
    logout,
  }
}
