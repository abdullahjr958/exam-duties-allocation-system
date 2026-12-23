import { defineConfig } from 'vitest/config';
export default defineConfig({ test: {
  include: ['**/tests/**/*.test.ts', '**/tests/**/*.test.tsx'],
  exclude: ['**/node_modules/**', '**/dist/**', '**/*.integration.test.ts', '.local/**', '.superpowers/**', '.playwright-mcp/**'],
  testTimeout: 15000,
  pool: 'forks', maxWorkers: 2
} });
