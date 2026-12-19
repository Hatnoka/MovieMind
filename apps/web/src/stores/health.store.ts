import { defineStore } from 'pinia';
import { ref } from 'vue';
import { fetchApiHealth, type ApiHealthData } from '@/services/api';

export const useHealthStore = defineStore('health', () => {
  const health = ref<ApiHealthData | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const checkedAt = ref<string | null>(null);

  async function checkHealth(): Promise<void> {
    loading.value = true;
    error.value = null;
    try {
      const envelope = await fetchApiHealth();
      health.value = envelope.data;
      checkedAt.value = envelope.meta.timestamp;
    } catch (err: unknown) {
      health.value = null;
      error.value = err instanceof Error ? err.message : 'Unable to reach MovieMind API';
    } finally {
      loading.value = false;
    }
  }

  return {
    health,
    loading,
    error,
    checkedAt,
    checkHealth,
  };
});
