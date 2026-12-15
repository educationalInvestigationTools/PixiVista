# Architecture

Each component presented by this library will be a Vue component. Each component involves four parties: the user, Vue, Pixi, and the domain.

These four parties are assembled by a container: the composition root that creates, wires, starts, and disposes the component. The parties do not call each other directly: commands are sent to the domain, and the views read the domain projection at whatever moment they decide. The time the domain takes to update the projection is part of the time it takes the views to show the user's intent.

Vue renders controls, settings, annotations, toolbars, and overlays — the fast, interactive surface — while Pixi renders the remaining details, where the GPU is needed, via WebGPU. As a consequence, Vue rendering and Pixi rendering operate at different cadences.

Both Pixi and Vue have internal state that they own and use to determine what they render. They also derive their own projections from the domain projection, which acts as a read-only snapshot.

For example, on the Pixi side, the projection Pixi derives from the domain projection tells it what has to be rendered, but it is Pixi's job to get the data, do the layout, and finally render it.

Things become more complicated because Vue and Pixi also take user input: there is a feedback loop in which they render, show the result to the user, the user sees it and interacts, and they render again, and so on.

Situations:

- Vue and Pixi render at different time scales: Vue's rendering work is light, while Pixi's is not.
- User input can affect Vue-local state directly — for example, a draft in a menu — or it can be directed to the domain logic, such as changing the current viewport. All of these interactions require an architecture with defined roles and flows of information, so the component can scale into something generic, flexible, extensible, and performant enough.

Take a PlotComponent as an example:

Both surfaces are painted in the browser's frame cycle. Vue schedules its reactive DOM updates on its next tick (a microtask before paint); Pixi draws on its own requestAnimationFrame ticker. The difference is cost: Vue's work is light, while Pixi's rendering and data work — fetching data, normalizing it — can take longer than the frame budget and delay its update; that computation must not freeze the component. Because of this, Vue and Pixi can momentarily disagree, so eventual consistency is expected.

Convergence is guaranteed by the state boundary: Vue and Pixi own only their internal presentation state and never write shared state; the domain is the single writer, and both views derive their projections from the same read-only snapshot. Pixi may lag when its work exceeds a frame, but it converges to the latest snapshot.

The component logic will reside in the domain and should be testable in isolation. The domain publishes a projection of its state that acts as a read-only snapshot; both Pixi and Vue derive their own projections from it, so each can render what it needs.

Extensibility follows the same split: the domain describes what should be rendered in generic terms, while Vue and Pixi provide the capabilities that know how to render each kind of control or plot.

The expected flow, starting from the user, is:

User sees the whole component: a mix of the Vue view and the Pixi view.

View = projection + local presentation state + capabilities to receive input.

Final component = Vue view + Pixi view, wired by the container over the same domain projection.

The flow starts from the Vue view because in a PlotComponent Vue owns the DOM container and captures canvas gestures. Pixi can also receive input; when it does, the same two cases apply: it updates its own presentation state or sends a command to the domain.

User interacts with the Vue view. There are two cases:

- Changes to view-local state — hover, focus, scroll position, a draft — are handled by the view and its internal state. Vue repaints on its next tick.
- Changes to domain-owned state — for example, the viewport — are sent as a command to the domain. The command is fire-and-forget: the domain treats it as a notification, not as a request for data. The handler should be as fast as possible: it validates and publishes a new projection of its state that acts as a snapshot, from which both Pixi and Vue derive their own projections. It does not wait for Pixi.

Vue uses its reactivity to track the domain projection and build its own read-only projection of the viewport. That projection is the response. Vue repaints when the projection changes. The domain is responsible for the time between receiving the command and publishing the projection: any action triggered by the change runs asynchronously, without blocking the publication. The domain does not predict the result; it publishes the projection.

The same projection acts as the snapshot input for Pixi. Pixi derives its render projection from it, fetches the data, computes the layout, and renders asynchronously. Pixi reads the latest projection at its own cadence and updates its own state; that is Pixi's responsibility.

Shared presentation config — theme, height per channel, resolution — is shared state owned by the domain. Vue and Pixi consume it through their projections.

Quality settings follow the same rule: the domain owns the chosen quality, Vue exposes the controls, and Pixi applies it to its rendering work. Performance metrics feed back to the domain within the user's quality cap.
