import { createAuthClient } from "better-auth/react";

// Same origin: requests go to /api/auth/* on this web app and are forwarded to leap-api.
export const authClient = createAuthClient();

export const { signIn, signUp, signOut, useSession } = authClient;
