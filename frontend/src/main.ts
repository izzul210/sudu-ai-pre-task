import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import './styles/base.css';

import { createPinia } from 'pinia';
import { createApp } from 'vue';
import { connectSession } from './api/http';
import App from './App.vue';
import { useAuthStore } from './stores/auth';

const app = createApp(App).use(createPinia());

const auth = useAuthStore();
connectSession({ getToken: () => auth.token, onSessionExpired: auth.signOut });

app.mount('#app');
