// A published app sleeps between visits, and the database closes its connections meanwhile. The first
// visitor afterwards would be handed a dead one, so work that is safe to repeat is simply run again.

/** The connection itself was lost, as opposed to the database refusing the statement. */
export function connectionLost(err: unknown): boolean {
  const { code, message } = (err ?? {}) as { code?: unknown; message?: unknown };
  // Class 08: connection errors. Class 57P: the database shut the connection, or is still starting.
  if (typeof code === "string" && /^(08|57P|ECONNRESET$|ECONNREFUSED$|EPIPE$)/.test(code)) return true;
  // What the pg driver says when the other end just goes away.
  return typeof message === "string" && /^(Connection terminated|Client (has encountered a connection error|was closed))/.test(message);
}

/** The first pause lets the pool hear about its other dead connections; the second lets a database wake up. */
const PAUSES_MS = [50, 750];

/** Runs `work`, and runs it again if its database connection turns out to be dead. Only for work that is safe to repeat. */
export async function reconnecting<T>(work: () => Promise<T>): Promise<T> {
  for (const pause of PAUSES_MS) {
    try {
      return await work();
    } catch (err) {
      if (!connectionLost(err)) throw err;
      await new Promise((done) => setTimeout(done, pause));
    }
  }
  return work();
}
