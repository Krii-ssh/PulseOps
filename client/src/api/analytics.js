import apiClient from './client.js';

export async function getAnalyticsSummary() {
  const { data } = await apiClient.get('/analytics/summary');
  return data;
}
