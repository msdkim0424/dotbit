// Stand-in for src/lib/supabase.ts under node: every call goes to globalThis.__client (set by a test).
export const isSupabaseConfigured = true;
const c = () => globalThis.__client;
export const supabase = {
  auth: {
    getSession: (...a) => c().auth.getSession(...a),
    onAuthStateChange: (cb) => {
      globalThis.__authCb = cb;
      return { data: { subscription: { unsubscribe() {} } } };
    },
    signOut: async () => { globalThis.__signedOut = true; return { error: null }; },
    signInWithOtp: async () => ({ error: null }),
  },
  from: (...a) => c().from(...a),
  rpc: (...a) => c().rpc(...a),
};
