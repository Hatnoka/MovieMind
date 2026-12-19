<script setup lang="ts">
import Button from 'primevue/button';
import Tag from 'primevue/tag';
import { onMounted } from 'vue';
import { useHealthStore } from '@/stores/health.store';

const healthStore = useHealthStore();

onMounted(() => {
  void healthStore.checkHealth();
});
</script>

<template>
  <section class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-white">System Health Status</h1>
        <p class="mt-1 text-sm text-slate-400">
          Live check against NestJS <code>/api/v1/health</code> via Axios &amp; Pinia.
        </p>
      </div>
      <Button
        label="Refresh Check"
        icon="pi pi-refresh"
        :loading="healthStore.loading"
        @click="healthStore.checkHealth()"
      />
    </div>

    <div class="rounded-xl border border-slate-800 bg-slate-900 p-6">
      <div class="flex items-center justify-between">
        <span class="text-sm font-medium text-slate-300">Backend API</span>
        <Tag v-if="healthStore.health?.status === 'ok'" value="ONLINE" severity="success" />
        <Tag v-else-if="healthStore.loading" value="CHECKING" severity="info" />
        <Tag v-else value="UNREACHABLE" severity="danger" />
      </div>

      <dl
        v-if="healthStore.health"
        class="mt-6 grid gap-4 border-t border-slate-800 pt-4 text-sm sm:grid-cols-2"
      >
        <div>
          <dt class="text-slate-400">Service</dt>
          <dd class="font-mono text-white">
            {{ healthStore.health.service }}
          </dd>
        </div>
        <div>
          <dt class="text-slate-400">Version</dt>
          <dd class="font-mono text-white">
            {{ healthStore.health.version }}
          </dd>
        </div>
        <div>
          <dt class="text-slate-400">Environment</dt>
          <dd class="font-mono text-white">
            {{ healthStore.health.environment }}
          </dd>
        </div>
        <div>
          <dt class="text-slate-400">Uptime (s)</dt>
          <dd class="font-mono text-white">
            {{ healthStore.health.uptimeSeconds }}
          </dd>
        </div>
      </dl>

      <p
        v-if="healthStore.error"
        class="mt-4 rounded-lg border border-red-900 bg-red-950/60 p-3 text-sm text-red-200"
      >
        {{ healthStore.error }}
      </p>

      <p v-if="healthStore.checkedAt" class="mt-4 text-xs text-slate-500">
        Last checked: {{ healthStore.checkedAt }}
      </p>
    </div>
  </section>
</template>
