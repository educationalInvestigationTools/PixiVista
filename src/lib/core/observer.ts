export interface ObserverLifecycle {
    init(): Promise<void>
    destroy(): Promise<void>
}

export type ObserverErrorHandler = (error: Error) => void

export interface ObserverOptions<T> {
    areEqual: (left: T, right: T) => boolean
    clone: (value: T) => T
    currentValue: () => T
    onError: ObserverErrorHandler
    refreshIntervalMs?: number
}

export class ObserverNotStartedError extends Error {
    constructor() {
        super('Observer cannot refresh before it is initialized')
        this.name = 'ObserverNotStartedError'
    }
}

export abstract class Observer<T> implements ObserverLifecycle {
    private lastObservedValue: T | null = null
    private timeoutId: ReturnType<typeof setTimeout> | null = null
    private serial: Promise<void> = Promise.resolve()
    private generation = 0
    private disposed = false
    private destroyed = false
    private started = false
    private destroyPromise: Promise<void> | null = null
    private readonly refreshIntervalMs: number
    private readonly areEqual: (left: T, right: T) => boolean
    private readonly clone: (value: T) => T
    private readonly currentValueObserver: () => T
    private readonly onError: ObserverErrorHandler

    protected constructor(options: ObserverOptions<T>) {
        const refreshIntervalMs = options.refreshIntervalMs ?? 1000 / 30
        if (!Number.isFinite(refreshIntervalMs) || refreshIntervalMs <= 0) {
            throw new RangeError(`Invalid observer refresh interval: ${refreshIntervalMs}`)
        }
        this.areEqual = options.areEqual
        this.clone = options.clone
        this.currentValueObserver = options.currentValue
        this.onError = options.onError
        this.refreshIntervalMs = refreshIntervalMs
    }

    async init() {
        if (this.destroyed) {
            throw new Error('Observer cannot be initialized after destroy')
        }
        this.stop()
        this.lastObservedValue = null
        this.disposed = false
        this.started = true
        this.generation += 1
        const generation = this.generation
        await this.enqueueTick(generation)
        this.scheduleNext(generation)
    }

    async refreshNow(): Promise<void> {
        if (!this.isActive) {
            throw new ObserverNotStartedError()
        }
        await this.enqueueTick(this.generation, true)
    }

    protected get isActive(): boolean {
        return this.started && !this.disposed && !this.destroyed
    }

    protected get isDisposed(): boolean {
        return !this.isActive
    }

    private scheduleNext(generation: number) {
        if (!this.isActive || generation !== this.generation) {
            return
        }
        this.timeoutId = setTimeout(() => {
            this.timeoutId = null
            void this.enqueueTick(generation).finally(() => this.scheduleNext(generation))
        }, this.refreshIntervalMs)
    }

    private enqueueTick(generation: number, force = false): Promise<void> {
        const tick = this.serial.then(() => this.runTick(generation, force))
        this.serial = tick.catch((error: Error) => this.handleUnexpectedFailure(error))
        return tick
    }

    private async runTick(generation: number, force = false) {
        if (!this.isActive || generation !== this.generation) {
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
            const failure = error instanceof Error ? error : new Error(String(error))
            this.handleError(failure)
        }
    }

    protected handleError(error: Error) {
        this.stop()
        this.onError(error)
    }

    private handleUnexpectedFailure(error: Error) {
        this.stop()
        console.error('Observer tick failed; observation stopped', error)
    }

    protected stop() {
        this.disposed = true
        this.started = false
        this.generation += 1
        if (this.timeoutId === null) {
            return
        }
        clearTimeout(this.timeoutId)
        this.timeoutId = null
    }

    destroy(): Promise<void> {
        if (this.destroyPromise === null) {
            this.destroyed = true
            this.stop()
            this.destroyPromise = Promise.resolve()
        }
        return this.destroyPromise
    }

    abstract update(currentObserved: T): Promise<void>
}
