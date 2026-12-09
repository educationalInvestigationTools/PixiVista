import { describe, expect, it } from 'vitest'
import { generateRandomString } from '@/debugComponents/shared/randomString'

describe('generateRandomString', () => {
    it('respects the requested length bounds', () => {
        for (let sample = 0; sample < 50; sample++) {
            const value = generateRandomString(2, 5)
            expect(value.length).toBeGreaterThanOrEqual(2)
            expect(value.length).toBeLessThanOrEqual(5)
        }
    })

    it('supports a fixed length', () => {
        expect(generateRandomString(4, 4)).toHaveLength(4)
    })

    it('uses only alphanumeric characters', () => {
        expect(generateRandomString(100, 100)).toMatch(/^[A-Za-z0-9]+$/)
    })
})
