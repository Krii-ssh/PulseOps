import apiClient from './client.js';

export async function listServices(params = {}) {
  const { data } = await apiClient.get('/services', { params });
  return data;
}

export async function createService(payload) {
  const { data } = await apiClient.post('/services', payload);
  return data;
}

export async function updateService(id, payload) {
  const { data } = await apiClient.patch(`/services/${id}`, payload);
  return data;
}
