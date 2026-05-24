import type { User } from "firebase/auth";

/** True when this Auth session is the user's first sign-in (new account). */
export function isNewFirebaseAuthUser(user: User | null | undefined): boolean {
  if (!user?.metadata.creationTime || !user.metadata.lastSignInTime) return false;
  return user.metadata.creationTime === user.metadata.lastSignInTime;
}
