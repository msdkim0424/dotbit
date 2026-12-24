// Sends the app's Supabase client module to the stub, so sync.ts and api.ts load under node.
const stub = new URL("./supabase-stub.mjs", import.meta.url).href;
export async function resolve(specifier, context, next) {
  if (/\/lib\/supabase(\.ts)?$/.test(specifier)) return { url: stub, shortCircuit: true };
  return next(specifier, context);
}
