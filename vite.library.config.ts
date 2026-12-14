import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ plugins: [react()], build: { outDir: 'dist-react', lib: { entry: 'src/index.ts', formats: ['es'], fileName: 'index' }, rollupOptions: { external: ['react','react/jsx-runtime','react-dom','react-dom/server','three'], output: { preserveModules: true, preserveModulesRoot: 'src' } } } });
