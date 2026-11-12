// Apply before loading the server/framework so runtime output stays error-only.
const silent = () => {}
for (const level of ['log', 'info', 'debug', 'warn']) console[level] = silent
