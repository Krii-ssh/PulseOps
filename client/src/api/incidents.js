import apiClient from './client.js';

export async function listIncidents(params = {}) {
  const { data } = await apiClient.get('/incidents', { params });
  return data;
}

export async function getIncident(id) {
  const { data } = await apiClient.get(`/incidents/${id}`);
  return data;
}

export async function createIncident(payload) {
  const { data } = await apiClient.post('/incidents', payload);
  return data;
}

export async function simulateIncident() {
  const { data } = await apiClient.post('/incidents/simulate', {});
  return data;
}

export async function updateIncidentStatus(id, payload) {
  const { data } = await apiClient.patch(`/incidents/${id}/status`, payload);
  return data;
}

export async function addIncidentTimelineEntry(id, note) {
  const { data } = await apiClient.post(`/incidents/${id}/timeline`, { note });
  return data;
}

export async function assignIncident(id, assigneeId) {
  const { data } = await apiClient.patch(`/incidents/${id}/assign`, { assigneeId });
  return data;
}
