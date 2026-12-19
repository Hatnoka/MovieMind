<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router';
</script>

<template>
  <div class="flex min-h-screen flex-col bg-slate-950 text-slate-100">
    <header class="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
      <div class="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <RouterLink
          to="/"
          class="flex items-center gap-2 text-lg font-semibold tracking-tight text-white"
        >
          <i class="pi pi-video text-emerald-400" />
          <span>MovieMind</span>
        </RouterLink>
        <nav class="flex items-center gap-6 text-sm font-medium">
          <RouterLink
            to="/"
            class="text-slate-300 transition hover:text-white"
            active-class="text-emerald-400"
          >
            Home
          </RouterLink>
          <RouterLink
            to="/health"
            class="text-slate-300 transition hover:text-white"
            active-class="text-emerald-400"
          >
            System Health
          </RouterLink>
        </nav>
      </div>
    </header>

    <main class="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
      <RouterView />
    </main>

    <footer class="border-t border-slate-800 py-6 text-center text-xs text-slate-400">
      <p>MovieMind Scientific Research Platform — Phase 01 (M0) Workspace Shell</p>
      <p class="mt-1">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </footer>
  </div>
</template>
