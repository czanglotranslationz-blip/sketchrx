import type { Metadata } from "next";
import { MoveSketchLogo } from "@/components/MoveSketchLogo";
import { LoginForm } from "./LoginForm";
import { LoginSessionRedirect } from "./LoginSessionRedirect";

export const metadata: Metadata = {
  title: "Sign in",
};

const LOGIN_CARD_BG = "#fffdf8";
const LOGIN_CARD_RULE = "rgba(219, 234, 254, 0.42)";

export default function LoginPage() {
  const showFirebaseHint = process.env.NODE_ENV === "development";

  return (
    <>
      <LoginSessionRedirect />

      <div className="flex min-h-full flex-1 flex-col items-center justify-center px-4 py-16">
        <div className="relative w-full max-w-md">
          <div
            className="relative isolate rounded-sm px-8 pb-8 pt-10 shadow-[0_4px_6px_-1px_rgba(0,0,0,0.08),0_10px_30px_-5px_rgba(0,0,0,0.12),inset_0_0_0_1px_rgba(26,24,20,0.08)]"
            style={{
              backgroundColor: LOGIN_CARD_BG,
              backgroundImage: `repeating-linear-gradient(
                to bottom,
                transparent,
                transparent 31px,
                ${LOGIN_CARD_RULE} 31px,
                ${LOGIN_CARD_RULE} 32px
              )`,
            }}
          >
            <div
              className="pointer-events-none absolute bottom-0 top-0 -z-10 w-px"
              style={{ left: "52px", background: "rgba(252, 165, 165, 0.4)" }}
              aria-hidden
            />

            <div className="mb-8 flex flex-col items-center text-ink">
              <div className="flex w-full max-w-sm items-center justify-center gap-1 sm:gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/press.png"
                  alt=""
                  aria-hidden
                  className="h-[100px] w-auto max-w-[34%] flex-1 object-contain object-right"
                />
                <MoveSketchLogo height={96} className="mx-auto shrink-0" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/squat.png"
                  alt=""
                  aria-hidden
                  className="h-[100px] w-auto max-w-[34%] flex-1 object-contain object-left"
                />
              </div>
              <svg
                className="mx-auto mt-2 block"
                width="220"
                height="8"
                viewBox="0 0 220 8"
                fill="none"
                aria-hidden
              >
                <path
                  d="M4 5.5 C40 3.5, 80 6.5, 110 4.5 C140 2.5, 180 6, 216 4.5"
                  stroke="#2563eb"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  opacity="0.4"
                />
                <path
                  d="M10 7 C55 5, 100 7.5, 145 6 C172 5, 198 7, 214 6.5"
                  stroke="#2563eb"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  opacity="0.2"
                />
              </svg>
              <p className="mt-4 text-center text-sm text-ink-muted">
                Hand-drawn exercise programs for your clients.
              </p>
            </div>

            <svg
              className="mb-6 w-full"
              height="6"
              viewBox="0 0 400 6"
              preserveAspectRatio="none"
              aria-hidden
            >
              <path
                d="M0 3 C50 1.5, 100 4.5, 150 3 C200 1.5, 250 4.5, 300 3 C340 1.8, 370 4, 400 3"
                stroke="rgba(26,24,20,0.1)"
                strokeWidth="1.5"
                fill="none"
                strokeLinecap="round"
              />
            </svg>

            <LoginForm />

            {showFirebaseHint && (
              <p className="mt-8 text-center text-xs text-ink-muted/70">
                Dev: requires{" "}
                <code className="font-mono text-[11px]">NEXT_PUBLIC_FIREBASE_*</code> in{" "}
                <code className="font-mono text-[11px]">.env.local</code>
              </p>
            )}
          </div>

          <div
            className="absolute inset-x-1 -bottom-1.5 -z-10 rounded-sm"
            style={{
              height: "100%",
              background: "rgba(26,24,20,0.06)",
              filter: "blur(2px)",
            }}
            aria-hidden
          />
        </div>
      </div>
    </>
  );
}
