import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '@/services/api';
import { useHealthStore } from '@/stores/health.store';

describe('useHealthStore (M0)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('stores health payload when API responds ok', async () => {
    vi.spyOn(api, 'fetchApiHealth').mockResolvedValue({
      success: true,
      data: {
        status: 'ok',
        service: 'moviemind-api',
        version: '0.1.0',
        environment: 'test',
        uptimeSeconds: 12,
        database: 'not_configured_in_m0',
      },
      meta: {
        requestId: 'req-1',
        timestamp: '2026-12-19T00:00:00.000Z',
      },
    });

    const store = useHealthStore();
    await store.checkHealth();

    expect(store.loading).toBe(false);
    expect(store.error).toBeNull();
    expect(store.health?.status).toBe('ok');
    expect(store.health?.service).toBe('moviemind-api');
    expect(store.checkedAt).toBe('2026-12-19T00:00:00.000Z');
  });

  it('records error cleanly when API is unreachable', async () => {
    vi.spyOn(api, 'fetchApiHealth').mockRejectedValue(new Error('Network Error'));

    const store = useHealthStore();
    await store.checkHealth();

    expect(store.loading).toBe(false);
    expect(store.health).toBeNull();
    expect(store.error).toBe('Network Error');
  });
});
