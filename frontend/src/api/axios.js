import axios from 'axios';

const api = axios.create({
    // Важливо: localhost працює у браузері користувача, тому тут не "backend", а localhost
    baseURL: 'http://localhost:8000', 
});

// Автоматично додавати токен, якщо він є
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

export default api;