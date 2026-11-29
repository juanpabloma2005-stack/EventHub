<script setup>
const { apiFetch } = useAuth()

const events = ref([])
const categories = ref([])
const pending = ref(true)
const errorMessage = ref('')

const filters = reactive({
  search: '',
  category: '',
  location: '',
  maxPrice: '',
  dateFrom: '',
  dateTo: '',
  page: 1,
})

const pagination = reactive({
  total: 0,
  totalPages: 1,
})

async function loadCategories() {
  try {
    categories.value = await apiFetch('/categories')
  } catch (err) {
    console.error(err)
  }
}

async function loadEvents() {
  pending.value = true
  errorMessage.value = ''

  try {
    const params = new URLSearchParams()
    if (filters.search) params.set('search', filters.search)
    if (filters.category) params.set('category', filters.category)
    if (filters.location) params.set('location', filters.location)
    if (filters.maxPrice !== '') params.set('maxPrice', filters.maxPrice)
    if (filters.dateFrom) params.set('dateFrom', filters.dateFrom)
    if (filters.dateTo) params.set('dateTo', filters.dateTo)
    params.set('page', String(filters.page))
    params.set('limit', '9')

    const result = await apiFetch(`/events?${params.toString()}`)
    events.value = result.items || []
    pagination.total = result.total || 0
    pagination.totalPages = result.totalPages || 1
  } catch (err) {
    errorMessage.value = err.message
  } finally {
    pending.value = false
  }
}

function applyFilters() {
  filters.page = 1
  loadEvents()
}

function changePage(newPage) {
  filters.page = newPage
  loadEvents()
}

onMounted(async () => {
  await Promise.all([loadCategories(), loadEvents()])
})
</script>

<template>
  <section class="page">
    <div>
      <h1>Explorar Eventos Disponibles</h1>
      <p>Descubre conferencias, conciertos y talleres, y reserva tu entrada digital con código QR.</p>
    </div>

    <form class="card filter-bar" @submit.prevent="applyFilters">
      <div class="field">
        <label>Buscar</label>
        <input v-model="filters.search" class="input" placeholder="Nombre o descripción..." />
      </div>

      <div class="field">
        <label>Categoría</label>
        <select v-model="filters.category" class="select">
          <option value="">Todas</option>
          <option v-for="cat in categories" :key="cat._id" :value="cat._id">
            {{ cat.name }}
          </option>
        </select>
      </div>

      <div class="field">
        <label>Ubicación</label>
        <input v-model="filters.location" class="input" placeholder="Ciudad o lugar..." />
      </div>

      <div class="field">
        <label>Precio máx.</label>
        <input v-model="filters.maxPrice" type="number" min="0" class="input" placeholder="Ej. 50" />
      </div>

      <div class="field">
        <label>Desde fecha</label>
        <input v-model="filters.dateFrom" type="date" class="input" />
      </div>

      <div class="field">
        <label>Hasta fecha</label>
        <input v-model="filters.dateTo" type="date" class="input" />
      </div>

      <div class="filter-bar__actions">
        <button type="submit" class="btn">Filtrar</button>
      </div>
    </form>

    <p v-if="pending">Cargando eventos...</p>
    <p v-else-if="errorMessage" class="error-msg">{{ errorMessage }}</p>
    <p v-else-if="events.length === 0" class="card">No se encontraron eventos con los filtros seleccionados.</p>

    <div v-else class="grid">
      <article v-for="ev in events" :key="ev._id" class="card event-card">
        <img
          v-if="ev.imageUrl"
          :src="ev.imageUrl"
          :alt="ev.name"
          class="event-card__img"
        />
        <div class="event-card__body">
          <span class="badge">{{ ev.category?.name || 'General' }}</span>
          <h3>{{ ev.name }}</h3>
          <p class="event-card__meta">
            <strong>Fecha:</strong> {{ new Date(ev.date).toLocaleString() }}<br />
            <strong>Lugar:</strong> {{ ev.location }}<br />
            <strong>Espacios:</strong> {{ ev.availableSpots }} / {{ ev.maxCapacity }}<br />
            <strong>Precio:</strong> {{ ev.price === 0 ? 'Gratis' : `$${ev.price}` }}<br />
            <strong>Calificación:</strong> ★ {{ ev.averageRating || 0 }} ({{ ev.reviewCount || 0 }})
          </p>
          <NuxtLink :to="`/events/${ev._id}`" class="btn">
            Ver Detalle y Reservar
          </NuxtLink>
        </div>
      </article>
    </div>

    <div v-if="pagination.totalPages > 1" class="pagination">
      <button
        type="button"
        class="btn btn--secondary"
        :disabled="filters.page <= 1"
        @click="changePage(filters.page - 1)"
      >
        Anterior
      </button>
      <span>Página {{ filters.page }} de {{ pagination.totalPages }}</span>
      <button
        type="button"
        class="btn btn--secondary"
        :disabled="filters.page >= pagination.totalPages"
        @click="changePage(filters.page + 1)"
      >
        Siguiente
      </button>
    </div>
  </section>
</template>

<style scoped>
.filter-bar {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 0.85rem;
  align-items: end;
}

.event-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.event-card__img {
  width: 100%;
  height: 160px;
  object-fit: cover;
  border-radius: 6px;
  margin-bottom: 0.75rem;
}

.event-card__meta {
  font-size: 0.9rem;
  color: var(--v-muted);
}

.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
}
</style>
