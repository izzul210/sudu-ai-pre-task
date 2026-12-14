<script setup lang="ts">
import { useAuthStore } from './stores/auth';
import DashboardView from './views/DashboardView.vue';
import SignInView from './views/SignInView.vue';

const auth = useAuthStore();
</script>

<template>
  <DashboardView v-if="auth.isSignedIn" />
  <SignInView v-else />
</template>
