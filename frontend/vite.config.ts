import path from 'node:path';
import fs from 'node:fs';
import dotenv from 'dotenv';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const root=path.resolve(__dirname,'..');
const read=(file:string)=>fs.existsSync(file)?dotenv.parse(fs.readFileSync(file)):{};
const settings={...read(path.join(root,'.env')),...read(path.join(root,'backend/.env')),...process.env};
const port=Number(settings.PORT||4000);
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid backend PORT');
const target='http://127.0.0.1:'+port;
export default defineConfig({
  envDir: path.resolve(__dirname, '..'),
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target,
        changeOrigin: true
      },
      '/health': {target,changeOrigin:true},
      '/socket.io': {
        target,
        ws: true,
        changeOrigin: true
      }
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
          motion: ['framer-motion'],
          forms: ['react-hook-form', '@hookform/resolvers', 'zod']
        }
      }
    }
  }
});
