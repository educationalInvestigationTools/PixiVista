const VIEWPORT_EQUALITY_TOLERANCE_SECONDS = 1e-10

export function cloneViewPort(viewPort: ViewPort): ViewPort {
    return new ViewPort(viewPort.startSeconds, viewPort.lengthSeconds)
}

export class ViewPort {
    startSeconds: number
    lengthSeconds: number

    constructor(startSeconds: number, lengthSeconds: number) {
        this.startSeconds = startSeconds
        this.lengthSeconds = lengthSeconds
    }

    static equal(a: ViewPort, b: ViewPort) {
        return (
            Math.abs(a.lengthSeconds - b.lengthSeconds) <= VIEWPORT_EQUALITY_TOLERANCE_SECONDS &&
            Math.abs(a.startSeconds - b.startSeconds) <= VIEWPORT_EQUALITY_TOLERANCE_SECONDS
        )
    }
}
