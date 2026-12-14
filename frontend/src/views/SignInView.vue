<script setup lang="ts">
import { ref } from 'vue';
import { toMessage } from '../api/http';
import { ORDER_STATUSES } from '../api/types';
import StackLight from '../components/StackLight.vue';
import TextField from '../components/TextField.vue';
import { useAuthStore } from '../stores/auth';

const DEMO_ACCOUNT = { username: 'manager', password: 'demo1234' };

const auth = useAuthStore();
const username = ref('');
const password = ref('');
const error = ref<string | null>(null);
const isSigningIn = ref(false);

async function submit() {
  if (isSigningIn.value) return;
  if (!username.value.trim() || !password.value) {
    error.value = 'Enter your username and password.';
    return;
  }

  isSigningIn.value = true;
  error.value = null;
  try {
    await auth.signIn(username.value, password.value);
  } catch (cause) {
    error.value = toMessage(cause);
  } finally {
    isSigningIn.value = false;
  }
}

function signInWithDemoAccount() {
  username.value = DEMO_ACCOUNT.username;
  password.value = DEMO_ACCOUNT.password;
  submit();
}
</script>

<template>
  <div class="page">
    <header class="intro">
      <p class="brand"><StackLight class="mark" :lit="ORDER_STATUSES" /> SuDu AI ERP</p>
      <p class="pitch">Every production order, with the most urgent on top.</p>
    </header>

    <main class="main">
      <form class="form" novalidate @submit.prevent="submit">
        <h1>Sign in</h1>

        <p v-if="error ?? auth.signOutReason" class="message message--error" role="alert">
          {{ error ?? auth.signOutReason }}
        </p>

        <TextField
          v-model="username"
          label="Username"
          name="username"
          autocomplete="username"
          autocapitalize="none"
          required
        />
        <TextField
          v-model="password"
          label="Password"
          name="password"
          type="password"
          autocomplete="current-password"
          required
        />
        <button class="button button--primary" type="submit" :aria-disabled="isSigningIn">
          {{ isSigningIn ? 'Signing in…' : 'Sign in' }}
        </button>

        <div class="demo">
          <p>
            Just looking? The demo account is <strong>{{ DEMO_ACCOUNT.username }}</strong> with the
            password <strong>{{ DEMO_ACCOUNT.password }}</strong>.
          </p>
          <button type="button" class="button" @click="signInWithDemoAccount">Use the demo account</button>
        </div>
      </form>
    </main>
  </div>
</template>

<style scoped>
.page {
  display: grid;
  grid-template-rows: auto 1fr;
  min-height: 100dvh;
  background: var(--surface);
}

.intro {
  display: grid;
  align-content: space-between;
  gap: 1rem;
  padding: 1.25rem var(--gutter);
  background: var(--cabinet);
  color: #fff;
}

.brand {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  font-family: var(--font-label);
  font-size: 1.125rem;
  font-weight: 600;
}

.mark {
  background: #1d2224;
}

.pitch {
  display: none;
  max-width: 20ch;
  font-family: var(--font-label);
  font-size: clamp(2rem, 4vw, 3.25rem);
  font-weight: 600;
  line-height: 1.1;
  text-wrap: balance;
}

.main {
  display: grid;
  align-items: start;
  justify-items: center;
  padding: 2.5rem var(--gutter);
}

.form {
  display: grid;
  gap: 1.125rem;
  width: min(100%, 22rem);
}

h1 {
  font-size: 1.875rem;
}

.demo {
  display: grid;
  gap: 0.75rem;
  margin-top: 0.5rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--line);
  color: var(--ink-muted);
  font-size: 0.9375rem;
}

.demo strong {
  color: var(--ink);
  font-weight: 600;
}

.demo .button {
  color: var(--ink);
}

@media (min-width: 56rem) {
  .page {
    grid-template-rows: none;
    grid-template-columns: 5fr 6fr;
  }

  .intro {
    padding: 2rem;
  }

  .pitch {
    display: block;
  }

  .main {
    align-items: center;
  }
}
</style>
