import axios from 'axios';
import i18n from './i18n.js';
import store from './store';
import router from './router';

const api = axios.create({
  baseURL: import.meta.env.VITE_NODE_HOST,
  headers: {
    'Content-type': 'application/json',
  },
});

api.interceptors.request.use(
  res => {
    const token = store.getters.token;
    if (token) {
      res.headers['Authorization'] = token;
    }
    return res;
  },
  error => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  res => {
    return res;
  },
  error => {
    // A 401 from the login form means wrong username or password. Let the form show it.
    const isLogin = error.config?.url === '/logg_inn';
    if (error.response?.status === 401 && !isLogin) {
      store.dispatch('logout');
      const { path, fullPath } = router.currentRoute.value;
      if (path !== '/logginn') {
        router.push({ path: '/logginn', query: { nextUrl: fullPath } });
      }
      return new Promise(() => {});
    }
    if (!error.response || error.response.status == 502) {
      console.log(error);
      store.dispatch('show_snackbar', {
        message: i18n.global.t('varsler.server_error'),
        color: 'error',
      });
      return new Promise(() => {});
    }
    return Promise.reject(error);
  }
);

export default api;
