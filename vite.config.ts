import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
export default defineConfig(({ command }) => ({
  // The React dev plugin injects an inline script the page policy blocks, so dev uses plain esbuild JSX.
  plugins: command === 'build' ? [react()] : [],
  esbuild: { jsx: 'automatic' },
  base: './',
  build: { target: ['chrome111', 'safari16.4', 'firefox113'] },
}));
