import { createServer } from "node:net";

/** Probe without stopping or changing another process that owns the port. */
export function assertPortAvailable(port, host = "127.0.0.1") {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", error => reject(new Error(
      `Cannot start Operra: ${host}:${port} is unavailable (${error.code}). Stop the existing server before running pnpm dev.`,
    )));
    server.listen({ host, port, exclusive: true }, () => server.close(error => error ? reject(error) : resolve()));
  });
}
