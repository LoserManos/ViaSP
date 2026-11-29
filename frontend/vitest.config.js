import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './tests/setup.js',
    include: ['tests/**/*.test.{js,jsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/main.jsx', 'src/mocks/**', 'src/componentes/dev/**'],
      reporter: ['text', 'json-summary', 'json'],
      thresholds: {
        'src/servicos/**': { lines: 80, statements: 80, functions: 80 },
        'src/hooks/**': { lines: 80, statements: 80, functions: 80 },
        'src/telas/**': { lines: 70, statements: 70 },
        'src/componentes/**': { lines: 70, statements: 70 },
      },
    },
  },
})
