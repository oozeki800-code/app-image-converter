import { defineConfig } from 'vitest/config';

// GitHub Pages (https://<user>.github.io/app-image-converter/) でも動くよう相対パスで出力
export default defineConfig({
  base: './',
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
