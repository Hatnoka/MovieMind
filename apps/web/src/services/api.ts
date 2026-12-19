import axios from 'axios';

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  meta: {
    requestId: string;
    timestamp: string;
  };
}

export interface ApiHealthData {
  status: string;
  service: string;
  version: string;
  environment: string;
  uptimeSeconds: number;
  database: string;
}

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1',
  timeout: 5000,
  withCredentials: true,
  headers: {
    'X-Requested-With': 'MovieMind-SPA',
  },
});

export async function fetchApiHealth(): Promise<ApiEnvelope<ApiHealthData>> {
  const response = await apiClient.get<ApiEnvelope<ApiHealthData>>('/health');
  return response.data;
}
