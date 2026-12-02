// Starter template; copy to repo root after installing compatible Vite and React plugin.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/kubeverse/',
  build: { sourcemap: false },
});
