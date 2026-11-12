import {defineConfig} from 'vitest/config';
import {fileURLToPath} from 'node:url';
// Unit tests run in Node. Next itself enforces the marker at the client boundary.
export default defineConfig({resolve:{alias:{'server-only':fileURLToPath(new URL('./node_modules/next/dist/compiled/server-only/empty.js',import.meta.url))}},test:{setupFiles:['./tests/no-external-network.ts'],include:['tests/**/*.test.ts']}});
