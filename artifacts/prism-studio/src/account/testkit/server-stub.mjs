// Stand-in for src/account/server.ts under node: every request goes to globalThis.__client (a
// FakeServer client, set by a test); signing in and out is reported with signIn() in harness.mjs.
export const ACCOUNT_KEY = "dotbit:account:v1";
const c = () => globalThis.__client;
let listener = () => {};
export const currentAccount = () => c()?.account() ?? null;
export const onAccountChange = (l) => {
  listener = l;
  globalThis.__authCb = (account) => l(account);
  return () => {};
};
export const accountServer = new Proxy({}, { get: (_t, k) => (...a) => c()[k](...a) });
export const refreshAccount = async () => currentAccount();
export const requestSignInLink = async () => {};
export const completeSignIn = async () => currentAccount();
export const endSession = async () => {
  globalThis.__signedOut = true;
};
void listener;
