# Normalized Agent Specification (Passes UOR-STE1 Linter)

1. The server receives a `settle-request` for a task.
2. The server checks the `task-status` of the task.
3. If the `task-status` is not `active-status`, then the server rejects the `settle-request` and returns an error.
4. If the `task-status` is `active-status`, then the task transitions to `settled-status`.
5. When the task transitions to `settled-status`, the server writes the output to the store.
6. Theorem: If the server accepts the `settle-request`, then the `task-status` before the request is `active-status`.
