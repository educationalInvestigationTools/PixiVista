import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
    plugins: [vue()],
    resolve: {
        alias: {
            '@assets/': fileURLToPath(new URL('./src/assets/', import.meta.url)),
            '@': fileURLToPath(new URL('./src/lib/', import.meta.url)),
        },
    },
    test: {
        environment: 'node',
        include: ['src/**/__tests__/**/*.test.ts'],
    },
})
