export abstract class Observer<T> {
    private lastObservedValue: T | null = null
    private intervalId: ReturnType<typeof setInterval> | null = null
    protected readonly debouncedRefreshRate
    private readonly areEqual: (arg0: T, arg1: T) => boolean
    private readonly clone: (arg0: T) => T
    private readonly currentValueObserver: () => T

    protected constructor(
        areEqual: (arg0: T, arg1: T) => boolean,
        clone: (arg0: T) => T,
        currentValue: () => T,
        callsPerSecond : number = 30
    ) {
        this.areEqual = areEqual
        this.clone = clone
        this.currentValueObserver = currentValue
        this.debouncedRefreshRate = 1000 / callsPerSecond
    }

    async init() {
        this.stop()
        this.lastObservedValue = null
        this.intervalId = setInterval(async () => {
            let flag = true
            const nextObservedValue = this.currentValueObserver()
            if (this.lastObservedValue !== null) {
                if (this.areEqual(nextObservedValue, this.lastObservedValue)) {
                    flag = false
                }
            }
            if (flag) {
                const cloned = this.clone(nextObservedValue)
                await this.update(cloned)
                this.lastObservedValue = cloned
            }
        }, this.debouncedRefreshRate)
    }

    /**
     * Stops the observation interval. Subclasses must call this from their
     * destroy path so a detached observer does not keep running.
     */
    protected stop() {
        if (this.intervalId === null) {
            return
        }
        clearInterval(this.intervalId)
        this.intervalId = null
    }

    abstract update(currentObserved: T): Promise<void>

    abstract destroy(): Promise<void>
}
