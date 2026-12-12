# Wild Agent Specification (Fails UOR-STE1 Linter)

When a settlement request is received from an agent, we must first ensure that the task is currently active and hasn't already been settled or cancelled.
Utilizing an invalid task ID or attempting to settle a task that has already terminated will result in the request being rejected with an error; otherwise, the server updates the task's state to settled and persists the result.
We state that the transition of the task is valid.
