import { defineConfig, loadEnv } from 'vite';
export default defineConfig(({ command, mode }) => {
  const env = { ...loadEnv(mode, process.cwd()), ...process.env };
  if (command === 'build') {
    const required = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_STORAGE_BUCKET', 'VITE_FIREBASE_APP_ID'];
    const missing = required.filter(key => !env[key]?.trim());
    if (missing.length) throw new Error(`Admin build requires Firebase configuration: ${missing.join(', ')}. Set these in admin/.env.local or the build environment.`);
    if (env.VITE_USE_EMULATORS === 'true') throw new Error('Admin production builds must use the live Firebase project. Disable VITE_USE_EMULATORS.');
  }
  return {
  server: { proxy: { '/api': { target: 'http://127.0.0.1:5000', changeOrigin: true } } },
  build: { rollupOptions: { output: { manualChunks: { firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore', 'firebase/storage'], react: ['react', 'react-dom/client'] } } } },
  };
});
