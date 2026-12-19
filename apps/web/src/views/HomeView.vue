<script setup lang="ts">
import Button from 'primevue/button';
import Card from 'primevue/card';
import { useRouter } from 'vue-router';

const router = useRouter();

const subsystems = [
  {
    title: 'Web Frontend',
    detail: 'Vue 3, TypeScript, Vite, Tailwind CSS, PrimeVue, Pinia, Vue Router, Axios, Vitest.',
  },
  {
    title: 'Modular Monolith API',
    detail: 'NestJS, TypeScript, Prisma ORM (M1), REST /api/v1, Swagger/OpenAPI, Jest.',
  },
  {
    title: 'ML & Data Service',
    detail: 'Python, FastAPI, Pandas, NumPy, Scikit-learn, Surprise, Pytest, Ruff.',
  },
];

function goToHealth(): void {
  void router.push('/health');
}
</script>

<template>
  <section class="space-y-8">
    <div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-8">
      <p class="text-xs font-semibold uppercase tracking-widest text-emerald-400">
        Blueprint v2.0.1 · Milestone M0
      </p>
      <h1 class="mt-2 text-3xl font-bold tracking-tight text-white">Welcome to MovieMind</h1>
      <p class="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
        Scientific research information system for automated movie data acquisition, reproducible
        Content-Based, Collaborative Filtering, and Hybrid recommendation evaluation.
      </p>
      <div class="mt-6">
        <Button
          label="Inspect System Health"
          icon="pi pi-heart"
          severity="success"
          @click="goToHealth"
        />
      </div>
    </div>

    <div class="grid gap-4 md:grid-cols-3">
      <Card
        v-for="item in subsystems"
        :key="item.title"
        class="border border-slate-800 bg-slate-900"
      >
        <template #title>
          <span class="text-base font-semibold text-white">{{ item.title }}</span>
        </template>
        <template #content>
          <p class="text-sm text-slate-300">
            {{ item.detail }}
          </p>
        </template>
      </Card>
    </div>
  </section>
</template>
