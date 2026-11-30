<script setup>
const { apiFetch } = useAuth()

const dashboard = ref(null)
const categories = ref([])
const loading = ref(true)
const errorMessage = ref('')
const successMessage = ref('')
const ticketCodeToValidate = ref('')
const reportResult = ref(null)
const editingEventId = ref(null)

const eventForm = reactive({
  name: '',
  description: '',
  category: '',
  location: '',
  date: '',
  maxCapacity: 50,
  price: 0,
  imageUrl: '',
  status: 'published',
})

async function loadOrganizerData() {
  loading.value = true
  errorMessage.value = ''

  try {
    const [dashData, catData] = await Promise.all([
      apiFetch('/dashboard/organizer'),
      apiFetch('/categories'),
    ])
    dashboard.value = dashData
    categories.value = catData || []
    if (categories.value.length > 0 && !eventForm.category) {
      eventForm.category = categories.value[0]._id
    }
  } catch (err) {
    errorMessage.value = err.message
  } finally {
    loading.value = false
  }
}

async function handleFileChange(e) {
  const file = e.target.files?.[0]
  if (!file) return

  errorMessage.value = ''
  try {
    const presign = await apiFetch('/storage/upload-url', {
      method: 'POST',
      body: JSON.stringify({
        fileName: file.name,
        contentType: file.type || 'image/jpeg',
        folder: 'events',
      }),
    })

    if (!presign.simulated) {
      const uploadRes = await fetch(presign.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'image/jpeg' },
        body: file,
      })

      if (!uploadRes.ok) {
        throw new Error(`Error al subir imagen a S3 (HTTP ${uploadRes.status}). Verifica tus llaves AWS en backend/.env.`)
      }
    }

    eventForm.imageUrl = presign.fileUrl
    successMessage.value = `Imagen subida correctamente a S3: ${presign.key}`
  } catch (err) {
    errorMessage.value = err.message
  }
}

function resetEventForm() {
  editingEventId.value = null
  eventForm.name = ''
  eventForm.description = ''
  eventForm.location = ''
  eventForm.date = ''
  eventForm.maxCapacity = 50
  eventForm.price = 0
  eventForm.imageUrl = ''
  eventForm.status = 'published'
  if (categories.value.length > 0) {
    eventForm.category = categories.value[0]._id
  }
}

async function startEditEvent(eventId) {
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const ev = await apiFetch(`/events/${eventId}`)
    editingEventId.value = ev._id
    eventForm.name = ev.name
    eventForm.description = ev.description
    eventForm.category = ev.category?._id || ev.category || ''
    eventForm.location = ev.location
    eventForm.date = ev.date ? new Date(ev.date).toISOString().slice(0, 16) : ''
    eventForm.maxCapacity = ev.maxCapacity
    eventForm.price = ev.price
    eventForm.imageUrl = ev.imageUrl || ''
    eventForm.status = ev.status === 'cancelled' ? 'draft' : ev.status
  } catch (err) {
    errorMessage.value = err.message
  }
}

async function handleSaveEvent() {
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const payload = {
      ...eventForm,
      date: new Date(eventForm.date).toISOString(),
    }

    if (editingEventId.value) {
      await apiFetch(`/events/${editingEventId.value}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
      successMessage.value = 'Evento actualizado correctamente.'
    } else {
      await apiFetch('/events', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      successMessage.value = 'Evento creado correctamente.'
    }

    resetEventForm()
    await loadOrganizerData()
  } catch (err) {
    errorMessage.value = err.message
  }
}

async function handleStatusChange(eventId, action) {
  errorMessage.value = ''
  successMessage.value = ''
  try {
    await apiFetch(`/events/${eventId}/${action}`, { method: 'PATCH' })
    successMessage.value = `Evento actualizado (${action}).`
    await loadOrganizerData()
  } catch (err) {
    errorMessage.value = err.message
  }
}

async function handleGenerateReport(eventId) {
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const res = await apiFetch(`/reports/events/${eventId}`, { method: 'POST' })
    reportResult.value = res
    successMessage.value = `Reporte generado en S3 (${res.key}).`
  } catch (err) {
    errorMessage.value = err.message
  }
}

async function handleValidateTicket() {
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const res = await apiFetch('/reservations/validate-ticket', {
      method: 'POST',
      body: JSON.stringify({ ticketCode: ticketCodeToValidate.value }),
    })
    successMessage.value = `Entrada ${res.ticketCode} validada para ${res.attendee?.name}.`
    ticketCodeToValidate.value = ''
    await loadOrganizerData()
  } catch (err) {
    errorMessage.value = err.message
  }
}

onMounted(loadOrganizerData)
</script>

<template>
  <section class="page">
    <h1>Dashboard del Organizador (RF-08)</h1>

    <p v-if="errorMessage" class="error-msg">{{ errorMessage }}</p>
    <p v-if="successMessage" class="success-msg">{{ successMessage }}</p>

    <div v-if="dashboard" class="grid">
      <div class="card">
        <h3>Eventos Creados</h3>
        <p class="stat">{{ dashboard.totalEventsCreated }} (Activos: {{ dashboard.activeEvents }})</p>
      </div>
      <div class="card">
        <h3>Reservaciones Activas</h3>
        <p class="stat">{{ dashboard.activeReservations }} / {{ dashboard.totalMaxCapacity }}</p>
      </div>
      <div class="card">
        <h3>Espacios Disponibles</h3>
        <p class="stat">{{ dashboard.totalAvailableSpots }}</p>
      </div>
      <div class="card">
        <h3>Porcentaje Ocupación</h3>
        <p class="stat">{{ dashboard.occupancyPercentage }}%</p>
      </div>
    </div>

    <div class="card form-grid">
      <h2>Validar Entrada Digital QR en Acceso al Evento (RF-06)</h2>
      <form class="qr-validator" @submit.prevent="handleValidateTicket">
        <input
          v-model="ticketCodeToValidate"
          class="input"
          placeholder="Código de entrada (ej. TKT-...)"
          required
        />
        <button type="submit" class="btn">Validar y Marcar Entrada como Usada</button>
      </form>
    </div>

    <div class="card form-grid">
      <h2>{{ editingEventId ? 'Editar Evento' : 'Crear Nuevo Evento (RF-04 y RC-03 S3)' }}</h2>
      <form class="form-grid" @submit.prevent="handleSaveEvent">
        <div class="field">
          <label>Nombre del evento</label>
          <input v-model="eventForm.name" required class="input" />
        </div>
        <div class="field">
          <label>Descripción</label>
          <textarea v-model="eventForm.description" rows="3" required class="textarea" />
        </div>
        <div class="grid">
          <div class="field">
            <label>Categoría</label>
            <select v-model="eventForm.category" required class="select">
              <option v-for="c in categories" :key="c._id" :value="c._id">{{ c.name }}</option>
            </select>
          </div>
          <div class="field">
            <label>Ubicación</label>
            <input v-model="eventForm.location" required class="input" />
          </div>
          <div class="field">
            <label>Fecha y hora</label>
            <input v-model="eventForm.date" type="datetime-local" required class="input" />
          </div>
          <div class="field">
            <label>Capacidad máxima</label>
            <input v-model="eventForm.maxCapacity" type="number" min="1" required class="input" />
          </div>
          <div class="field">
            <label>Precio ($)</label>
            <input v-model="eventForm.price" type="number" min="0" step="0.01" class="input" />
          </div>
          <div class="field">
            <label>Subir imagen a Amazon S3</label>
            <input type="file" accept="image/*" class="input" @change="handleFileChange" />
          </div>
        </div>
        <div class="event-row__actions">
          <button type="submit" class="btn">
            {{ editingEventId ? 'Guardar Cambios' : 'Crear Evento' }}
          </button>
          <button
            v-if="editingEventId"
            type="button"
            class="btn btn--secondary"
            @click="resetEventForm"
          >
            Cancelar Edición
          </button>
        </div>
      </form>
    </div>

    <div v-if="dashboard" class="card form-grid">
      <h2>Mis Eventos y Reportes Serverless (RC-01 / RC-02)</h2>
      <div v-for="ev in dashboard.eventBreakdown" :key="ev._id" class="card event-row">
        <div>
          <strong>{{ ev.name }}</strong> ({{ ev.status }})<br />
          <small>
            Fecha: {{ new Date(ev.date).toLocaleString() }} ·
            Ocupación: {{ ev.occupiedSpots }}/{{ ev.maxCapacity }} ({{ ev.occupancyPercentage }}%)
          </small>
        </div>
        <div class="event-row__actions">
          <button
            type="button"
            class="btn btn--secondary"
            @click="startEditEvent(ev._id)"
          >
            Editar
          </button>
          <button
            v-if="ev.status === 'draft'"
            type="button"
            class="btn"
            @click="handleStatusChange(ev._id, 'publish')"
          >
            Publicar
          </button>
          <button
            v-if="ev.status !== 'cancelled'"
            type="button"
            class="btn btn--danger"
            @click="handleStatusChange(ev._id, 'cancel')"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="btn btn--secondary"
            @click="handleGenerateReport(ev._id)"
          >
            Generar Reporte CSV (Lambda/S3)
          </button>
        </div>
      </div>

      <div v-if="reportResult" class="card">
        <h3>Último Reporte Generado</h3>
        <p>
          <strong>Archivo en S3:</strong> {{ reportResult.key }}<br />
          <strong>URL Descarga:</strong>
          <a :href="reportResult.downloadUrl" target="_blank" rel="noopener">
            {{ reportResult.downloadUrl }}
          </a>
        </p>
        <pre v-if="reportResult.csvPreview" class="csv-box">{{ reportResult.csvPreview }}</pre>
      </div>
    </div>
  </section>
</template>

<style scoped>
.stat {
  font-size: 1.65rem;
  font-weight: 800;
  color: var(--v-primary);
  margin: 0.35rem 0 0;
}

.qr-validator {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.qr-validator .input {
  flex: 1;
}

.event-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
}

.event-row__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.csv-box {
  background: #0f172a;
  color: #f8fafc;
  padding: 0.85rem;
  border-radius: 6px;
  overflow-x: auto;
  font-size: 0.82rem;
}
</style>
