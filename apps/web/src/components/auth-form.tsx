"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import type { LoginInput, RegisterInput } from "@arrakis/contracts";
import { setEventScope } from "@/lib/events";

const messages: Record<number, string> = {
  400: "Check the email, username, and password requirements and try again.",
  401: "Email or password is incorrect.",
  409: "That email or username is unavailable.",
};

export function AuthForm({ register, next }: { register: boolean; next: string }) {
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const errorRef = useRef<HTMLParagraphElement>(null);
  const title = register ? "Create an account" : "Sign in";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    const password = String(fields.get("password") ?? "");
    const input: LoginInput | RegisterInput = {
      email: String(fields.get("email") ?? ""), password,
      ...(register ? { username: String(fields.get("username") ?? "") } : {}),
    };
    setPending(true);
    setError("");
    try {
      const response = await fetch(register ? "/api/auth/register" : "/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
      });
      if (response.ok) {
        setEventScope(null);
        window.location.assign(next);
        return;
      }
      setError(messages[response.status] ?? "Sign-in is temporarily unavailable. Please try again.");
    } catch {
      setError("Could not reach Arrakis. Check your connection and try again.");
    }
    setPending(false);
    requestAnimationFrame(() => errorRef.current?.focus());
  }

  const field = "w-full rounded-lg border border-border bg-paper px-3 py-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
  return (
    <section className="mx-auto max-w-md px-4 py-10">
      <div className="space-y-5 rounded-2xl border border-border bg-surface p-6 text-ink shadow-sm">
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        <form method="post" action={register ? "/api/auth/register" : "/api/auth/login"} className="space-y-4" onSubmit={submit} aria-busy={pending}>
          <div className="space-y-1">
            <label htmlFor="auth-email" className="block text-sm font-semibold">Email</label>
            <input className={field} id="auth-email" name="email" type="email"
              autoComplete="username" spellCheck={false} enterKeyHint="next" maxLength={254} required />
          </div>
          {register && (
            <div className="space-y-1">
              <label htmlFor="auth-username" className="block text-sm font-semibold">Username</label>
              <input className={field} id="auth-username" name="username" autoComplete="nickname"
                autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="next" pattern="(?=.*[a-z_])[a-z0-9_]{3,32}" aria-describedby="username-hint" required />
              <p id="username-hint" className="text-sm text-muted">Use 3–32 lowercase letters, numbers, or underscores. Include a letter or underscore.</p>
            </div>
          )}
          <div className="space-y-1">
            <label htmlFor="auth-password" className="block text-sm font-semibold">Password</label>
            <input className={field} id="auth-password" name="password" type={showPassword ? "text" : "password"} required
              enterKeyHint="done"
              autoComplete={register ? "new-password" : "current-password"}
              maxLength={256} aria-describedby={register ? "password-hint" : undefined} />
            {register && <p id="password-hint" className="text-sm text-muted">Use 15–128 characters.</p>}
            <label className="mt-2 flex w-fit items-center gap-2 text-sm">
              <input type="checkbox" checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} />
              Show password
            </label>
          </div>
          {error && <p role="alert" tabIndex={-1} ref={errorRef} className="text-sm text-crimson">{error}</p>}
          <button type="submit" disabled={pending}
            className="w-full rounded-lg bg-ink px-4 py-2 font-semibold text-dune focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
            {pending ? (register ? "Creating account…" : "Signing in…") : title}
          </button>
        </form>
        <Link className="text-sm font-semibold underline"
          href={`${register ? "/login" : "/register"}?next=${encodeURIComponent(next)}`}>
          {register ? "Already registered? Sign in" : "New to Arrakis? Create an account"}
        </Link>
      </div>
    </section>
  );
}
