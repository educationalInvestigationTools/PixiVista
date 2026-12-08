import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Observer } from '@/core/observer'

class TestObserver extends Observer<number> {
    value = 0
    updates: number[] = []
    updateImpl: () => Promise<void> = async () => {}

    constructor(refreshIntervalMs = 1000) {
        super(
            (left, right) => left === right,
            (value) => value,
            () => this.value,
            refreshIntervalMs,
        )
    }

    update(value: number): Promise<void> {
        this.updates.push(value)
        return this.updateImpl()
    }
}

beforeEach(() => {
    vi.useFakeTimers()
})

afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
    vi.restoreAllMocks()
})

describe('Observer scheduling', () => {
    it('serializes the initial tick and refreshNow without overlapping updates', async () => {
        const observer = new TestObserver(10)
        observer.value = 1

        let resolveFirst: (() => void) | null = null
        const firstUpdate = new Promise<void>((resolve) => {
            resolveFirst = resolve
        })
        let active = 0
        let maxActive = 0
        observer.updateImpl = async () => {
            active += 1
            maxActive = Math.max(maxActive, active)
            await firstUpdate
            active -= 1
        }

        const initialized = observer.init()
        const refreshed = observer.refreshNow()
        await Promise.resolve()

        expect(maxActive).toBe(1)
        expect(observer.updates).toEqual([1])

        resolveFirst!()
        await initialized
        await refreshed

        expect(maxActive).toBe(1)
        expect(observer.updates).toEqual([1, 1])
        expect(vi.getTimerCount()).toBe(1)

        await observer.destroy()
    })

    it('stops the chain after an unexpected update failure', async () => {
        const error = new Error('boom')
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
        const observer = new TestObserver(10)
        observer.updateImpl = async () => {
            throw error
        }

        await observer.init()

        expect(errorSpy).toHaveBeenCalledTimes(1)
        expect(vi.getTimerCount()).toBe(0)

        observer.value = 2
        await vi.advanceTimersByTimeAsync(5000)
        expect(observer.updates).toHaveLength(1)

        await observer.destroy()
    })

    it('rejects init after destroy and makes destroy idempotent', async () => {
        const observer = new TestObserver(1000)
        await observer.init()
        await observer.destroy()
        await observer.destroy()

        await expect(observer.init()).rejects.toThrow(/after destroy/)
    })

    it('rejects an invalid refresh interval', () => {
        expect(() => new TestObserver(0)).toThrow(RangeError)
        expect(() => new TestObserver(Number.NaN)).toThrow(RangeError)
    })

    it('does not update after destroy when refreshNow is called', async () => {
        const observer = new TestObserver(1000)
        await observer.init()
        await observer.destroy()
        const updatesBefore = observer.updates.length

        await observer.refreshNow()
        expect(observer.updates).toHaveLength(updatesBefore)
    })
})
