import { defineConfig } from 'vite';
import base from './vite.config';

// Explicit local review configuration; no .env or production setting is changed.
export default defineConfig({
  ...base,
  define: { 'import.meta.env.VITE_API_URL': JSON.stringify('http://localhost:8011') },
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
});
