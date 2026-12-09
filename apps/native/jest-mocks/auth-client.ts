// The real auth client loads @better-auth/expo, which ships ESM that Jest's
// CJS mode cannot parse. Feature barrels (`@/features/x`) reach it through
// screens that read the session, so every suite gets this signed-out stub.
// A suite that needs a session mocks `@/shared/auth-client` itself.
export const authClient = {
  useSession: () => ({ data: null, isPending: false }),
  getCookie: () => "",
  signOut: async () => undefined,
};
