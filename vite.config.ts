import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

const STATIC_SITE_FILES = [
  'index.html',
  'home.html',
  'admin-login.html',
  'user.html',
  'admin.html',
  'main.html',
  'attendance.html',
  'diary.html',
  'students.html',
  'teachers.html',
  'staff.html',
  'fees.html',
  'exams.html',
  'syllabus.html',
  'calendar.html',
  'leaves.html',
  'notices.html',
  'settings.html',
  'styles.css',
  'firebase.js',
  'common.js',
];

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Serve & copy the pure multi-page HTML/CSS/JS site cleanly for both AI Studio and GitHub Pages.
      {
        name: 'copy-multipage-html-site',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const rootDir = path.resolve(import.meta.dirname);
          const distDir = path.resolve(rootDir, 'dist');
          if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });

          for (const file of STATIC_SITE_FILES) {
            const src = path.join(rootDir, file);
            if (fs.existsSync(src)) {
              fs.copyFileSync(src, path.join(distDir, file));
            }
          }
          const pagesSrc = path.join(rootDir, 'pages');
          if (fs.existsSync(pagesSrc)) {
            fs.cpSync(pagesSrc, path.join(distDir, 'pages'), { recursive: true, force: true });
          }
          fs.writeFileSync(path.join(distDir, '.nojekyll'), '');
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." still resolve in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const rootDir = path.resolve(import.meta.dirname);
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
