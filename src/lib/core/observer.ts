export interface ObserverLifecycle {
    init(): Promise<void>
    destroy(): Promise<void>
}

export abstract class Observer<T> implements ObserverLifecycle {
    private lastObservedValue: T | null = null
    private timeoutId: ReturnType<typeof setTimeout> | null = null
    private serial: Promise<void> = Promise.resolve()
    private generation = 0
    private disposed = false
    private destroyed = false
    protected readonly refreshIntervalMs: number
    private readonly areEqual: (arg0: T, arg1: T) => boolean
    private readonly clone: (arg0: T) => T
    private readonly currentValueObserver: () => T

    protected constructor(
        areEqual: (arg0: T, arg1: T) => boolean,
        clone: (arg0: T) => T,
        currentValue: () => T,
        refreshIntervalMs: number = 1000 / 30,
    ) {
        if (!Number.isFinite(refreshIntervalMs) || refreshIntervalMs <= 0) {
            throw new RangeError(`Invalid observer refresh interval: ${refreshIntervalMs}`)
        }
        this.areEqual = areEqual
        this.clone = clone
        this.currentValueObserver = currentValue
        this.refreshIntervalMs = refreshIntervalMs
    }

    async init() {
        if (this.destroyed) {
            throw new Error('Observer cannot be initialized after destroy')
        }
        this.stop()
        this.lastObservedValue = null
        this.disposed = false
        this.generation += 1
        const generation = this.generation
        await this.enqueueTick(generation)
        this.scheduleNext(generation)
    }

    async refreshNow(): Promise<void> {
        if (this.disposed) {
            return
        }
        await this.enqueueTick(this.generation, true)
    }

    protected get isDisposed(): boolean {
        return this.disposed
    }

    private scheduleNext(generation: number) {
        if (this.disposed || generation !== this.generation) {
            return
        }
        this.timeoutId = setTimeout(() => {
            this.timeoutId = null
            void this.enqueueTick(generation).finally(() => this.scheduleNext(generation))
        }, this.refreshIntervalMs)
    }

    private enqueueTick(generation: number, force = false): Promise<void> {
        const tick = this.serial.then(() => this.runTick(generation, force))
        this.serial = tick.catch(() => {})
        return tick
    }

    private async runTick(generation: number, force = false) {
        if (this.disposed || generation !== this.generation) {
            return
        }
        try {
            const nextObservedValue = this.currentValueObserver()
            if (
                !force &&
                this.lastObservedValue !== null &&
                this.areEqual(nextObservedValue, this.lastObservedValue)
            ) {
                return
            }
            const cloned = this.clone(nextObservedValue)
            await this.update(cloned)
            if (generation === this.generation) {
                this.lastObservedValue = cloned
            }
        } catch (error) {
            this.handleError(error)
        }
    }

    protected handleError(error: unknown) {
        this.stop()
        console.error('Observer update failed; observation stopped', error)
    }

    protected stop() {
        this.disposed = true
        this.generation += 1
        if (this.timeoutId === null) {
            return
        }
        clearTimeout(this.timeoutId)
        this.timeoutId = null
    }

    protected async onDestroy(): Promise<void> {}

    async destroy(): Promise<void> {
        if (this.destroyed) {
            return
        }
        this.destroyed = true
        this.stop()
        await this.onDestroy()
    }

    abstract update(currentObserved: T): Promise<void>
}
