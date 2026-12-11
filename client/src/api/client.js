import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'pulseops_token';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Normalize Axios/API errors into `{ code, message, details }`.
 */
export function extractApiError(err) {
  const apiError = err?.response?.data?.error;
  if (apiError) {
    return {
      code: apiError.code || 'API_ERROR',
      message: apiError.message || 'Request failed',
      details: apiError.details || null,
    };
  }
  return {
    code: 'NETWORK_ERROR',
    message: err?.message || 'Unable to reach server',
    details: null,
  };
}

export default apiClient;
