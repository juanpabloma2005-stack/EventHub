<script setup>
const route = useRoute()
const { user, apiFetch } = useAuth()

const event = ref(null)
const reviews = ref([])
const loading = ref(true)
const reserving = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

const reviewForm = reactive({
  rating: 5,
  comment: '',
})

async function loadEventAndReviews() {
  loading.value = true
  errorMessage.value = ''

  try {
    const eventId = route.params.id
    const [eventData, reviewsData] = await Promise.all([
      apiFetch(`/events/${eventId}`),
      apiFetch(`/reviews?eventId=${eventId}`),
    ])
    event.value = eventData
    reviews.value = reviewsData.items || []
  } catch (err) {
    errorMessage.value = err.message
  } finally {
    loading.value = false
  }
}

async function handleReserve() {
  reserving.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const reservation = await apiFetch('/reservations', {
      method: 'POST',
      body: JSON.stringify({ eventId: event.value._id }),
    })
    successMessage.value = `¡Reservación confirmada! Código de entrada: ${reservation.ticketCode}. Revisa "Mis Entradas" para ver tu código QR.`
    await loadEventAndReviews()
  } catch (err) {
    errorMessage.value = err.message
  } finally {
    reserving.value = false
  }
}

async function handleCreateReview() {
  errorMessage.value = ''
  successMessage.value = ''

  try {
    await apiFetch('/reviews', {
      method: 'POST',
      body: JSON.stringify({
        eventId: event.value._id,
        rating: Number(reviewForm.rating),
        comment: reviewForm.comment,
      }),
    })
    reviewForm.comment = ''
    successMessage.value = 'Comentario y calificación publicados con éxito.'
    await loadEventAndReviews()
  } catch (err) {
    errorMessage.value = err.message
  }
}

async function handleDeleteReview(reviewId) {
  try {
    await apiFetch(`/reviews/${reviewId}`, { method: 'DELETE' })
    await loadEventAndReviews()
  } catch (err) {
    errorMessage.value = err.message
  }
}

onMounted(loadEventAndReviews)
</script>

<template>
  <section class="page">
    <p v-if="loading">Cargando evento...</p>
    <p v-if="errorMessage" class="error-msg">{{ errorMessage }}</p>
    <p v-if="successMessage" class="success-msg">{{ successMessage }}</p>

    <div v-if="event" class="card">
      <img
        v-if="event.imageUrl"
        :src="event.imageUrl"
        :alt="event.name"
        class="event-banner"
      />
      <span class="badge">{{ event.category?.name || 'Categoría' }}</span>
      <h1>{{ event.name }}</h1>
      <p>{{ event.description }}</p>

      <ul>
        <li><strong>Fecha y hora:</strong> {{ new Date(event.date).toLocaleString() }}</li>
        <li><strong>Ubicación:</strong> {{ event.location }}</li>
        <li><strong>Organizador:</strong> {{ event.organizer?.name }}</li>
        <li><strong>Capacidad:</strong> {{ event.availableSpots }} disponibles de {{ event.maxCapacity }}</li>
        <li><strong>Precio:</strong> {{ event.price === 0 ? 'Gratuito' : `$${event.price}` }}</li>
        <li><strong>Estado:</strong> {{ event.status }}</li>
        <li><strong>Calificación promedio:</strong> ★ {{ event.averageRating || 0 }} ({{ event.reviewCount || 0 }} reseñas)</li>
      </ul>

      <div v-if="user">
        <button
          type="button"
          class="btn"
          :disabled="reserving || event.availableSpots <= 0 || event.status !== 'published'"
          @click="handleReserve"
        >
          {{
            event.availableSpots <= 0
              ? 'Agotado'
              : reserving
                ? 'Reservando...'
                : 'Reservar Espacio y Generar Entrada QR'
          }}
        </button>
      </div>
      <p v-else>
        <NuxtLink to="/login" class="btn">Inicia sesión para reservar</NuxtLink>
      </p>
    </div>

    <div v-if="event" class="card form-grid">
      <h2>Comentarios y Calificaciones ({{ reviews.length }})</h2>

      <form v-if="user" class="form-grid" @submit.prevent="handleCreateReview">
        <div class="field">
          <label>Tu Calificación (1 a 5)</label>
          <select v-model="reviewForm.rating" class="select">
            <option :value="5">5 - Excelente</option>
            <option :value="4">4 - Muy bueno</option>
            <option :value="3">3 - Bueno</option>
            <option :value="2">2 - Regular</option>
            <option :value="1">1 - Malo</option>
          </select>
        </div>

        <div class="field">
          <label>Comentario (Requiere contar con reservación en el evento)</label>
          <textarea v-model="reviewForm.comment" rows="3" required class="textarea" />
        </div>

        <button type="submit" class="btn">Publicar Calificación</button>
      </form>

      <div v-if="reviews.length === 0">Aún no hay comentarios para este evento.</div>

      <div v-for="rev in reviews" :key="rev._id" class="card">
        <div class="review-header">
          <strong>{{ rev.author?.name || 'Usuario' }}</strong>
          <span>★ {{ rev.rating }} / 5</span>
        </div>
        <p>{{ rev.comment }}</p>
        <button
          v-if="user && (user._id === rev.author?._id || user.role === 'Administrator')"
          type="button"
          class="btn btn--danger"
          @click="handleDeleteReview(rev._id)"
        >
          Eliminar Comentario
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.event-banner {
  width: 100%;
  max-height: 340px;
  object-fit: cover;
  border-radius: 8px;
  margin-bottom: 1rem;
}

.review-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
