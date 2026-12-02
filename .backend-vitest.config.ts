import { defineConfig } from 'vitest/config';
import path from 'node:path';
export default defineConfig({ envDir: false, resolve: { alias: { '@': path.resolve('src') } }, oxc: { jsx: { runtime: 'automatic' } }, test: { globals: true, environment: 'jsdom', setupFiles: ['src/test/setup.ts'], include: ['src/test/backend-*.test.*', 'src/test/payment-security.test.ts'] } });

