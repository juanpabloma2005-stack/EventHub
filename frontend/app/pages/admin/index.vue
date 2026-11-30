<script setup>
const { apiFetch } = useAuth()

const stats = ref(null)
const users = ref([])
const categories = ref([])
const events = ref([])
const reservations = ref([])
const reviews = ref([])
const errorMessage = ref('')
const successMessage = ref('')

const newCategory = reactive({
  name: '',
  description: '',
})

async function loadAdminData() {
  errorMessage.value = ''
  try {
    const [statsData, usersData, categoriesData, eventsData, reservationsData, reviewsData] = await Promise.all([
      apiFetch('/dashboard/admin'),
      apiFetch('/users?limit=25'),
      apiFetch('/categories'),
      apiFetch('/events?limit=25'),
      apiFetch('/reservations/manage?limit=25'),
      apiFetch('/reviews?includeModerated=true&limit=25'),
    ])
    stats.value = statsData
    users.value = usersData.items || []
    categories.value = categoriesData || []
    events.value = eventsData.items || []
    reservations.value = reservationsData.items || []
    reviews.value = reviewsData.items || []
  } catch (err) {
    errorMessage.value = err.message
  }
}

async function handleCreateCategory() {
  errorMessage.value = ''
  successMessage.value = ''
  try {
    await apiFetch('/categories', {
      method: 'POST',
      body: JSON.stringify(newCategory),
    })
    newCategory.name = ''
    newCategory.description = ''
    successMessage.value = 'Categoría creada correctamente.'
    await loadAdminData()
  } catch (err) {
    errorMessage.value = err.message
  }
}

async function handleDeleteCategory(id) {
  try {
    await apiFetch(`/categories/${id}`, { method: 'DELETE' })
    await loadAdminData()
  } catch (err) {
    errorMessage.value = err.message
  }
}

async function handleUpdateUserRole(userId, role) {
  errorMessage.value = ''
  successMessage.value = ''
  try {
    await apiFetch(`/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    })
    successMessage.value = 'Rol de usuario actualizado.'
    await loadAdminData()
  } catch (err) {
    errorMessage.value = err.message
  }
}

async function handleToggleUserActive(userId, isActive) {
  errorMessage.value = ''
  successMessage.value = ''
  try {
    await apiFetch(`/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    })
    successMessage.value = isActive ? 'Usuario activado.' : 'Usuario desactivado.'
    await loadAdminData()
  } catch (err) {
    errorMessage.value = err.message
  }
}

async function handleModerateReview(reviewId, isModerated) {
  try {
    await apiFetch(`/reviews/${reviewId}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify({ isModerated }),
    })
    successMessage.value = 'Estado de moderación actualizado.'
    await loadAdminData()
  } catch (err) {
    errorMessage.value = err.message
  }
}

async function handleTriggerDailyCron() {
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const res = await apiFetch('/reports/daily-summary', { method: 'POST' })
    successMessage.value = `Proceso diario ejecutado: ${res.organizersNotified} organizadores notificados, ${res.remindersSent} recordatorios enviados.`
  } catch (err) {
    errorMessage.value = err.message
  }
}

onMounted(loadAdminData)
</script>

<template>
  <section class="page">
    <h1>Dashboard Administrativo (RF-09)</h1>

    <p v-if="errorMessage" class="error-msg">{{ errorMessage }}</p>
    <p v-if="successMessage" class="success-msg">{{ successMessage }}</p>

    <div v-if="stats" class="grid">
      <div class="card">
        <h3>Usuarios Totales</h3>
        <p class="stat">{{ stats.users.total }} (Organizadores: {{ stats.organizersCount }})</p>
      </div>
      <div class="card">
        <h3>Eventos Totales</h3>
        <p class="stat">{{ stats.events.total }} (Publicados: {{ stats.events.published }})</p>
      </div>
      <div class="card">
        <h3>Reservaciones</h3>
        <p class="stat">{{ stats.reservations.total }} (Confirmadas: {{ stats.reservations.confirmed }})</p>
      </div>
      <div class="card">
        <h3>Ocupación Global</h3>
        <p class="stat">{{ stats.globalOccupancyPercentage }}%</p>
      </div>
    </div>

    <div class="card">
      <h2>Automatización Cron Job Diario (RC-04)</h2>
      <p>Genera reportes CSV en S3 y envía notificaciones por correo SES a los organizadores y asistentes.</p>
      <button type="button" class="btn" @click="handleTriggerDailyCron">
        Ejecutar Tarea Programada Diaria Ahora
      </button>
    </div>

    <div class="card form-grid">
      <h2>Administrar Categorías</h2>
      <form class="inline-form" @submit.prevent="handleCreateCategory">
        <input v-model="newCategory.name" class="input" placeholder="Nombre categoría" required />
        <input v-model="newCategory.description" class="input" placeholder="Descripción" />
        <button type="submit" class="btn">Crear Categoría</button>
      </form>

      <div class="grid">
        <div v-for="c in categories" :key="c._id" class="card row-between">
          <div>
            <strong>{{ c.name }}</strong>
            <p>{{ c.description }}</p>
          </div>
          <button type="button" class="btn btn--danger" @click="handleDeleteCategory(c._id)">
            Eliminar
          </button>
        </div>
      </div>
    </div>

    <div class="card form-grid">
      <h2>Administrar Usuarios y Roles</h2>
      <div v-for="u in users" :key="u._id" class="card row-between">
        <div>
          <strong>{{ u.name }}</strong> · {{ u.email }}
          <span class="badge">{{ u.role }}</span>
          <span class="badge">{{ u.isActive ? 'Activo' : 'Inactivo' }}</span>
        </div>
        <div class="inline-form">
          <select
            :value="u.role"
            class="select role-select"
            @change="handleUpdateUserRole(u._id, $event.target.value)"
          >
            <option value="Attendee">Attendee</option>
            <option value="Organizer">Organizer</option>
            <option value="Administrator">Administrator</option>
          </select>
          <button
            type="button"
            class="btn btn--secondary"
            @click="handleToggleUserActive(u._id, !u.isActive)"
          >
            {{ u.isActive ? 'Desactivar' : 'Activar' }}
          </button>
        </div>
      </div>
    </div>

    <div class="card form-grid">
      <h2>Consultar Eventos de la Plataforma</h2>
      <div v-for="ev in events" :key="ev._id" class="card row-between">
        <div>
          <strong>{{ ev.name }}</strong> <span class="badge">{{ ev.status }}</span><br />
          <small>
            Organizador: {{ ev.organizer?.name }} ·
            Fecha: {{ new Date(ev.date).toLocaleString() }} ·
            Cupos: {{ ev.availableSpots }} / {{ ev.maxCapacity }}
          </small>
        </div>
        <NuxtLink :to="`/events/${ev._id}`" class="btn btn--secondary">Ver</NuxtLink>
      </div>
    </div>

    <div class="card form-grid">
      <h2>Consultar Reservaciones</h2>
      <div v-for="resItem in reservations" :key="resItem._id" class="card row-between">
        <div>
          <strong>{{ resItem.ticketCode }}</strong> <span class="badge">{{ resItem.status }}</span><br />
          <small>
            Evento: {{ resItem.event?.name }} ·
            Asistente: {{ resItem.attendee?.name }} ({{ resItem.attendee?.email }})
          </small>
        </div>
      </div>
    </div>

    <div class="card form-grid">
      <h2>Moderación de Comentarios</h2>
      <div v-for="r in reviews" :key="r._id" class="card row-between">
        <div>
          <strong>{{ r.author?.name }}</strong> en <em>{{ r.event?.name }}</em> (★ {{ r.rating }})
          <p>{{ r.comment }}</p>
        </div>
        <button
          type="button"
          class="btn btn--secondary"
          @click="handleModerateReview(r._id, !r.isModerated)"
        >
          {{ r.isModerated ? 'Restaurar' : 'Ocultar (Moderar)' }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.stat {
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--v-primary);
  margin: 0.35rem 0 0;
}

.inline-form {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.inline-form .input {
  flex: 1;
}

.row-between {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
}

.role-select {
  width: auto;
}
</style>
