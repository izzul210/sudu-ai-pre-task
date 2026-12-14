<script setup lang="ts">
import { ORDER_STATUSES } from '../api/types';
import { useAuthStore } from '../stores/auth';
import StackLight from './StackLight.vue';

const auth = useAuthStore();
</script>

<template>
  <header class="header">
    <span class="brand">
      <StackLight class="mark" :lit="ORDER_STATUSES" />
      SuDu AI ERP
    </span>
    <span class="account">
      <span class="avatar" aria-hidden="true">{{ auth.username.charAt(0) }}</span>
      <span class="user"><span class="visually-hidden">Signed in as </span>{{ auth.username }}</span>
      <button type="button" class="sign-out" @click="auth.signOut()">Sign out</button>
    </span>
  </header>
</template>

<style scoped>
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  min-height: 3.5rem;
  padding: 0 var(--gutter);
  background: var(--cabinet);
  color: #fff;
}

.brand,
.account {
  display: flex;
  align-items: center;
  gap: 0.625rem;
}

.brand {
  font-family: var(--font-label);
  font-size: 1.125rem;
  font-weight: 600;
  white-space: nowrap;
}

/* The lamps' own housing is the same grey as the header. */
.mark {
  background: #1d2224;
}

.avatar {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  background: #565f63;
  font-weight: 600;
  text-transform: uppercase;
}

.sign-out {
  min-height: 2.25rem;
  margin-left: 0.25rem;
  padding: 0 0.75rem;
  border: 1px solid #7b8589;
  border-radius: var(--radius);
  background: none;
  color: inherit;
  white-space: nowrap;
  cursor: pointer;
}

.sign-out:hover {
  border-color: #fff;
}

.sign-out:focus-visible {
  outline-color: #fff;
}

.user {
  overflow: hidden;
  max-width: 12rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (pointer: coarse) {
  .sign-out {
    min-height: 2.75rem;
  }
}

/* On a phone the initial stands in for the name. */
@media (max-width: 29.99rem) {
  .user {
    position: absolute;
    width: 1px;
    height: 1px;
    clip-path: inset(50%);
  }
}
</style>
