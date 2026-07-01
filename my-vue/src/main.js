import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import dayjs from 'dayjs'
import isBetween from 'dayjs/plugin/isBetween'

import App from './App.vue'
import router from './router'

dayjs.extend(isBetween)

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.mount('#app')
