import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      include: ['src/**/*.js'],
      exclude: ['src/server.js', 'src/config/swagger.js', 'src/config/prisma.js'],
      thresholds: {
        lines: 85,
      },
    },
  },
});
