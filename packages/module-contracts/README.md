# Buffalo module contracts

This pure package owns the versioned, serializable descriptors accepted by [ADR 0007](../../docs/adr/0007-compile-deep-modules-through-shared-capability-and-surface-runtimes.md).

It does not own domain records, persistence, identity resolution, permission grants, Action execution, Watch lifecycles, executable implementations, renderer code, routing, or a dynamic plugin system. A module manifest points to implemented domain seams through inspectable references. The application composition root maps those references to statically controlled implementations; it must not pass manifest strings to an unrestricted dynamic import.

Jobs and Events remain in their current owners. Their manifests, static reference checks, and parity tests prove the boundary without moving canonical records or publication logic. The production Object and Explore surfaces now compose those records through the registered runtime.
