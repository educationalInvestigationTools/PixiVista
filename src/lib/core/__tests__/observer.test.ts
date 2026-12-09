import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Observer, ObserverNotStartedError } from '@/core/observer'

class TestObserver extends Observer<number> {
    value = 0
    updates: number[] = []
    updateImpl: () => Promise<void> = async () => {}
    readonly errorHandler: ReturnType<typeof vi.fn>

    constructor(refreshIntervalMs = 1000, onError = vi.fn()) {
        super({
            areEqual: (left, right) => left === right,
            clone: (value) => value,
            currentValue: () => this.value,
            refreshIntervalMs,
            onError,
        })
        this.errorHandler = onError
    }

    get active(): boolean {
        return this.isActive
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

    it('stops the chain and reports an unexpected update failure once', async () => {
        const error = new Error('boom')
        const observer = new TestObserver(10)
        observer.updateImpl = async () => {
            throw error
        }

        await observer.init()

        expect(observer.errorHandler).toHaveBeenCalledTimes(1)
        expect(observer.errorHandler).toHaveBeenCalledWith(error)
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

    it('rejects refreshNow before init and after destroy', async () => {
        const observer = new TestObserver(1000)

        await expect(observer.refreshNow()).rejects.toBeInstanceOf(ObserverNotStartedError)

        await observer.init()
        await observer.destroy()
        const updatesBefore = observer.updates.length

        await expect(observer.refreshNow()).rejects.toBeInstanceOf(ObserverNotStartedError)
        expect(observer.updates).toHaveLength(updatesBefore)
        expect(observer.active).toBe(false)
    })

    it('joins concurrent destroy calls', async () => {
        const observer = new TestObserver(1000)
        await observer.init()

        const first = observer.destroy()
        const second = observer.destroy()

        expect(first).toBe(second)
        await first
        expect(observer.active).toBe(false)
    })
})
