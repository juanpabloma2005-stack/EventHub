<script setup>
const { apiFetch } = useAuth()

const reservations = ref([])
const loading = ref(true)
const cancellingId = ref('')
const errorMessage = ref('')
const successMessage = ref('')

async function loadMyReservations() {
  loading.value = true
  errorMessage.value = ''

  try {
    const res = await apiFetch('/reservations/my?limit=50')
    reservations.value = res.items || []
  } catch (err) {
    errorMessage.value = err.message
  } finally {
    loading.value = false
  }
}

async function handleCancel(reservationId) {
  if (cancellingId.value) return
  cancellingId.value = reservationId
  errorMessage.value = ''
  successMessage.value = ''

  try {
    await apiFetch(`/reservations/${reservationId}/cancel`, {
      method: 'PATCH',
    })
    successMessage.value = 'Reservación cancelada correctamente.'
    await loadMyReservations()
  } catch (err) {
    errorMessage.value = err.message
  } finally {
    cancellingId.value = ''
  }
}

onMounted(loadMyReservations)
</script>

<template>
  <section class="page">
    <h1>Mis Reservaciones y Entradas Digitales (QR)</h1>

    <p v-if="loading">Cargando tus entradas...</p>
    <p v-if="errorMessage" class="error-msg">{{ errorMessage }}</p>
    <p v-if="successMessage" class="success-msg">{{ successMessage }}</p>

    <p v-if="!loading && reservations.length === 0" class="card">
      Aún no tienes reservaciones registradas.
    </p>

    <div class="grid">
      <article v-for="item in reservations" :key="item._id" class="card ticket-card">
        <div>
          <span class="badge">{{ item.status.toUpperCase() }}</span>
          <h3>{{ item.event?.name }}</h3>
          <p>
            <strong>Código Entrada:</strong> <code>{{ item.ticketCode }}</code><br />
            <strong>Fecha Evento:</strong> {{ item.event?.date ? new Date(item.event.date).toLocaleString() : '' }}<br />
            <strong>Ubicación:</strong> {{ item.event?.location }}<br />
            <strong>Asistente:</strong> {{ item.attendee?.name }} ({{ item.attendee?.email }})<br />
            <strong>Fecha Reservación:</strong> {{ new Date(item.createdAt).toLocaleString() }}
          </p>
        </div>

        <div class="ticket-card__qr">
          <img :src="item.qrCodeDataUrl" :alt="item.ticketCode" />
        </div>

        <button
          v-if="item.status === 'confirmed'"
          type="button"
          class="btn btn--danger"
          :disabled="cancellingId === item._id"
          @click="handleCancel(item._id)"
        >
          {{ cancellingId === item._id ? 'Cancelando...' : 'Cancelar Reservación' }}
        </button>
      </article>
    </div>
  </section>
</template>

<style scoped>
.ticket-card {
  display: grid;
  gap: 0.85rem;
}

.ticket-card__qr {
  text-align: center;
}

.ticket-card__qr img {
  width: 170px;
  height: 170px;
  border: 1px solid var(--v-border);
  border-radius: 8px;
}
</style>
