<script setup>
const { user, logout } = useAuth()
const router = useRouter()

async function handleLogout() {
  await logout()
  router.push('/login')
}
</script>

<template>
  <header class="header">
    <div class="header__container">
      <NuxtLink to="/" class="header__brand">EventHub</NuxtLink>

      <nav class="header__nav">
        <NuxtLink to="/">Eventos</NuxtLink>

        <template v-if="user">
          <NuxtLink to="/my-reservations">Mis Entradas</NuxtLink>

          <NuxtLink
            v-if="user.role === 'Organizer' || user.role === 'Administrator'"
            to="/organizer"
          >
            Panel Organizador
          </NuxtLink>

          <NuxtLink
            v-if="user.role === 'Administrator'"
            to="/admin"
          >
            Panel Admin
          </NuxtLink>

          <span class="header__user">
            {{ user.name }} ({{ user.role }})
          </span>

          <button type="button" class="btn btn--secondary" @click="handleLogout">
            Salir
          </button>
        </template>

        <template v-else>
          <NuxtLink to="/login">Iniciar Sesión</NuxtLink>
          <NuxtLink to="/register" class="btn">Registrarse</NuxtLink>
        </template>
      </nav>
    </div>
  </header>
</template>

<style scoped>
.header {
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  position: sticky;
  top: 0;
  z-index: 10;
}

.header__container {
  max-width: 1140px;
  margin: 0 auto;
  padding: 0.85rem 1rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.header__brand {
  font-size: 1.35rem;
  font-weight: 800;
  color: var(--v-primary);
  text-decoration: none;
}

.header__nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
}

.header__nav a {
  text-decoration: none;
  color: var(--v-text);
  font-weight: 500;
}

.header__nav a.router-link-active:not(.btn) {
  color: var(--v-primary);
  font-weight: 700;
}

.header__user {
  font-size: 0.85rem;
  color: var(--v-muted);
}
</style>
