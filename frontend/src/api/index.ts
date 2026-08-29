import axios from 'axios';
import { ElMessage } from 'element-plus';

export const api = axios.create({
  baseURL: '/api',
  timeout: 60000,
  withCredentials: true
});

// Request interceptor: attach token from localStorage if exists
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('youzi_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const msg = error.response?.data?.error || error.message || '请求失败，请稍后重试';
    if (error.response?.status === 401) {
      // If visiting admin pages, redirect to login
      if (window.location.pathname.startsWith('/admin') && !window.location.pathname.startsWith('/admin/login')) {
        localStorage.removeItem('youzi_token');
        localStorage.removeItem('youzi_admin');
        window.location.href = '/admin/login';
      }
    }
    return Promise.reject(new Error(msg));
  }
);
