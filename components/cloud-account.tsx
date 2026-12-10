"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { Eye, EyeOff } from "lucide-react";
import { Dashboard } from "./dashboard";
import { supabase } from "./cloud-workspace";

export function CloudAccount() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [mode, setMode] = useState<"sign-in" | "register" | "forgot" | "reset">("sign-in");
  const [showAuth, setShowAuth] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      setReady(true);
      if (event === "PASSWORD_RECOVERY") {
        setMode("reset");
        setShowAuth(true);
      } else if (event === "SIGNED_OUT") {
        setShowAuth(false);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!ready) return <main className="content"><p role="status">Checking your session…</p></main>;
  if (supabase && (showAuth && (!session || mode === "reset"))) {
    return <AuthForm mode={mode} changeMode={setMode} onClose={() => { setMode("sign-in"); setShowAuth(false); }} />;
  }
  return <Dashboard key={session?.user.id ?? "local"} cloudUser={session?.user} onSignIn={supabase ? () => {
    setMode("sign-in");
    setShowAuth(true);
  } : undefined} onSignOut={async () => {
    const result = await supabase?.auth.signOut({ scope: "local" });
    if (result?.error) throw result.error;
  }} />;
}

const titles = { "sign-in": "Sign in", register: "Create an account", forgot: "Reset your password", reset: "Choose a new password" };

function AuthForm({ mode, changeMode, onClose }: {
  mode: keyof typeof titles;
  changeMode: (next: keyof typeof titles) => void;
  onClose: () => void;
}) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || busy) return;
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get("email") ?? "").trim();
    const password = String(fields.get("password") ?? "");
    const redirectTo = window.location.origin;
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) throw error;
        setMessage("If this email has an account, check your inbox for a reset link.");
      } else if (mode === "register") {
        const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } });
        if (error) throw error;
        setMessage("Check your inbox for a confirmation link.");
      } else if (mode === "reset") {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        onClose();
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onClose();
      }
    } catch (failure) {
      setError(true);
      setMessage(failure instanceof Error ? failure.message : "Could not complete the request.");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    if (!supabase || busy) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
      if (error) throw error;
    } catch {
      setError(true);
      setMessage("Could not start Google sign-in.");
    } finally {
      setBusy(false);
    }
  }

  function go(next: keyof typeof titles) {
    setMessage("");
    changeMode(next);
  }

  return <main className="content auth-page">
    <section className="settings-form auth-panel">
      <div className="auth-brand">
        <img className="auth-logo" src="/icons/klip-192.png" alt="" />
        <p className="auth-tagline">Save now. Find anytime.</p>
      </div>
      <h1>{titles[mode]}</h1>
      {(mode === "sign-in" || mode === "register") && <ul className="auth-benefits">
        <li>Your links sync across devices</li>
        <li>One private workspace per account</li>
        <li>Backed up in the cloud</li>
      </ul>}
      <form className="dialog-form" onSubmit={submit}>
        <fieldset className="dialog-form" disabled={busy}>
          {mode !== "reset" && <><label htmlFor="auth-email">Email</label><input id="auth-email" name="email" type="email" required autoComplete="email" /></>}
          {mode !== "forgot" && <><label htmlFor="auth-password">Password</label><div className="password-field"><input id="auth-password" name="password" type={showPassword ? "text" : "password"} required minLength={mode === "sign-in" ? undefined : 8} autoComplete={mode === "sign-in" ? "current-password" : "new-password"} /><button type="button" className="password-toggle" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"} disabled={busy}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></>}
          <button className="button primary form-action">{mode === "forgot" ? "Send reset email" : mode === "reset" ? "Save password" : titles[mode]}</button>
        </fieldset>
      </form>
      {message && <p className={error ? "error" : undefined} role={error ? "alert" : "status"}>{message}</p>}
      <div className="action-group">
        {mode === "sign-in" ? <>
          <button className="button" onClick={() => go("register")} disabled={busy}>Create an account</button>
          <button className="button" onClick={() => go("forgot")} disabled={busy}>Forgot password?</button>
          {process.env.NEXT_PUBLIC_KLIP_GOOGLE_AUTH === "true" && <button className="button" onClick={google} disabled={busy}>Continue with Google</button>}
        </> : mode !== "reset" && <button className="button" onClick={() => go("sign-in")} disabled={busy}>Back to sign in</button>}
        <button className="text-button" onClick={onClose} disabled={busy}>{mode === "reset" ? "Cancel reset" : "Back to browser workspace"}</button>
      </div>
    </section>
  </main>;
}
