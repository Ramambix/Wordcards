import axios from 'axios';

export const TOKEN_KEY = 'token';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000',
  timeout: 10000
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function getErrorMessage(error) {
  if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
    return null;
  }

  if (error.response?.data?.error) {
    return error.response.data.error;
  }

  if (error.request && !error.response) {
    return 'Нет связи с сервером. Проверьте, что API запущен на порту 3000.';
  }

  return error.message || 'Неизвестная ошибка';
}

export const login = (email, password) => api.post('/auth/login', { email, password });
export const fetchProfile = (config = {}) => api.get('/profile', config);
export const fetchCards = (params, config = {}) => api.get('/cards', { params, ...config });
export const addCard = (card) => api.post('/cards', card);
export const updateCard = (id, card) => api.patch(`/cards/${id}`, card);
export const deleteCard = (id) => api.delete(`/cards/${id}`);
export const fetchMyProgress = (config = {}) => api.get('/progress/me', config);
export const updateMyProgress = (cardId, learned) =>
  api.put(`/progress/me/${cardId}`, { learned });
