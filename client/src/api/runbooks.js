import apiClient from './client.js';

export async function listRunbooks(params = {}) {
  const { data } = await apiClient.get('/runbooks', { params });
  return data;
}

export async function getRunbook(id) {
  const { data } = await apiClient.get(`/runbooks/${id}`);
  return data;
}

export async function createRunbook(payload) {
  const { data } = await apiClient.post('/runbooks', payload);
  return data;
}

export async function updateRunbook(id, payload) {
  const { data } = await apiClient.patch(`/runbooks/${id}`, payload);
  return data;
}

export async function deleteRunbook(id) {
  const { data } = await apiClient.delete(`/runbooks/${id}`);
  return data;
}
