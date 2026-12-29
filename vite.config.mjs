import { defineConfig } from 'vite';
export default defineConfig({
  build: {
    lib: { entry: 'src/client/index.js', formats: ['es'], fileName: () => 'client.js' },
    outDir: 'dist', emptyOutDir: true,
    rollupOptions: { external: ['react', 'react-dom', '@pterodactyl/sdk', '@tanstack/react-query'] },
  },
});
