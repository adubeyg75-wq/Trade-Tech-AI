import { defineConfig } from 'vitest/config';

// Unit tests for the pure browser libraries (simulation, strategy parser, form rules). No DOM needed.
export default defineConfig({ test: { include: ['test/**/*.test.ts'], environment: 'node' } });
