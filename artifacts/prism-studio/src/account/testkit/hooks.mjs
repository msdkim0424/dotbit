// Sends the app's account server module to the stub, so sync.ts and api.ts load under node.
const stub = new URL("./server-stub.mjs", import.meta.url).href;
export async function resolve(specifier, context, next) {
  if (/\/server(\.ts)?$/.test(specifier) && context.parentURL?.includes("/src/account/")) return { url: stub, shortCircuit: true };
  return next(specifier, context);
}
