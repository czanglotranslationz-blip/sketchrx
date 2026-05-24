"use client";

import { useState } from "react";
import { getAuth, sendEmailVerification } from "firebase/auth";
import { useAuth } from "@/lib/auth";
import { isNewFirebaseAuthUser } from "@/lib/authSignup";
import { buildProtectedApiHeaders } from "@/lib/protectedApi";

type OAuthButtonProps = {
  onClick: () => void;
  disabled: boolean;
  label: string;
  icon: React.ReactNode;
};

function OAuthButton({ onClick, disabled, label, icon }: OAuthButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="relative z-10 flex w-full items-center justify-center gap-3 rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-medium text-ink shadow-sm transition hover:bg-white hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
    >
      {icon}
      {label}
    </button>
  );
}

function OrDivider() {
  return (
    <div className="relative flex items-center gap-3">
      <div className="flex-1 border-t border-border" />
      <span className="text-xs text-ink-muted">or</span>
      <div className="flex-1 border-t border-border" />
    </div>
  );
}

async function recordSignupForCurrentUser(): Promise<void> {
  const idToken = await getAuth().currentUser?.getIdToken();
  if (!idToken) return;
  const headers = await buildProtectedApiHeaders(idToken);
  await fetch("/api/auth/record-signup", {
    method: "POST",
    headers,
    body: JSON.stringify({ idToken }),
  }).catch(() => {/* non-critical */});
}

export function LoginForm() {
  const { signIn, signUp, signInWithGoogle, signInWithMicrosoft, signInWithApple, firebaseConfigured } =
    useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleOAuth(fn: () => Promise<void>) {
    if (!firebaseConfigured) {
      setError("Add Firebase keys to .env.local first.");
      return;
    }
    setError(null);
    setNotice(null);
    setPending(true);
    try {
      await fn();
      const user = getAuth().currentUser;
      if (isNewFirebaseAuthUser(user)) {
        const canRes = await fetch("/api/auth/can-signup", { method: "POST" });
        if (!canRes.ok) {
          const json = (await canRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(json.error ?? "Sign-up is not available from this network right now.");
        }
        await recordSignupForCurrentUser();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setPending(false);
    }
  }

  async function onEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!firebaseConfigured) {
      setError("Add Firebase keys to .env.local first.");
      return;
    }
    setPending(true);
    try {
      if (mode === "signin") {
        await signIn(email, password);
      } else {
        const canRes = await fetch("/api/auth/can-signup", { method: "POST" });
        if (!canRes.ok) {
          const json = (await canRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(json.error ?? "Sign-up is not available from this network right now.");
        }
        await signUp(email, password);
        const user = getAuth().currentUser;
        if (user) {
          await sendEmailVerification(user);
          await recordSignupForCurrentUser();
        }
        setNotice(
          "Account created. Check your inbox for a verification link before using AI generation.",
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="relative z-10 space-y-6">
      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-lg border border-accent/30 bg-accent/5 px-3 py-2 text-sm text-ink" role="status">
          {notice}
        </p>
      )}

      <form onSubmit={onEmailSubmit} className="relative z-10 space-y-4">
        <div className="flex overflow-hidden rounded-lg border border-border text-sm">
          <button
            type="button"
            onClick={() => setMode("signin")}
            className={`flex-1 py-1.5 transition ${mode === "signin" ? "bg-ink text-white" : "text-ink-muted hover:bg-paper-elevated"}`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={`flex-1 py-1.5 transition ${mode === "signup" ? "bg-ink text-white" : "text-ink-muted hover:bg-paper-elevated"}`}
          >
            Sign up
          </button>
        </div>
        <input
          type="email"
          autoComplete="email"
          required
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-ring"
        />
        <input
          type="password"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          required
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-ring"
        />
        <button
          type="submit"
          disabled={pending || !firebaseConfigured}
          className="mt-1 w-full rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-accent-hover disabled:opacity-50"
        >
          {pending ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
        </button>
      </form>

      <OrDivider />

      <div className="space-y-3">
        <OAuthButton
          onClick={() => void handleOAuth(signInWithGoogle)}
          disabled={pending || !firebaseConfigured}
          label="Continue with Google"
          icon={
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
              <path fill="#4285F4" d="M17.64 9.2a10 10 0 0 0-.16-1.76H9v3.33h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.87 2.68-6.55z"/>
              <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.91-2.26a5.4 5.4 0 0 1-8.05-2.84H.96v2.33A9 9 0 0 0 9 18z"/>
              <path fill="#FBBC05" d="M3.99 10.72A5.41 5.41 0 0 1 3.7 9c0-.6.1-1.18.28-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.05l3.03-2.33z"/>
              <path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.34l2.58-2.58A9 9 0 0 0 .96 4.95l3.03 2.33A5.36 5.36 0 0 1 9 3.58z"/>
            </svg>
          }
        />
        <OAuthButton
          onClick={() => void handleOAuth(signInWithMicrosoft)}
          disabled={pending || !firebaseConfigured}
          label="Continue with Microsoft"
          icon={
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
              <rect x="0" y="0" width="8.5" height="8.5" fill="#f25022"/>
              <rect x="9.5" y="0" width="8.5" height="8.5" fill="#7fba00"/>
              <rect x="0" y="9.5" width="8.5" height="8.5" fill="#00a4ef"/>
              <rect x="9.5" y="9.5" width="8.5" height="8.5" fill="#ffb900"/>
            </svg>
          }
        />
        <OAuthButton
          onClick={() => void handleOAuth(signInWithApple)}
          disabled={pending || !firebaseConfigured}
          label="Continue with Apple"
          icon={
            <svg width="18" height="18" viewBox="0 0 814 1000" aria-hidden fill="currentColor">
              <path d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76 0-103.7 40.8-165.9 40.8s-105-57.8-155.5-127.4C46 790.3 0 663.6 0 542.5c0-188.7 123.7-288.7 245.9-288.7 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z"/>
            </svg>
          }
        />
      </div>
    </div>
  );
}
