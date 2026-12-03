import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { HOSPITAL } from "../config";
import { useAuth } from "../auth";
import { USE_MOCK } from "../api";
import { Logo } from "../components/Layout";
import { Button, Field, inputCls, useToast } from "../components/ui";

const safe = (p) => (p && p.startsWith("/") && !p.startsWith("//") ? p : "/admin/dashboard");

export default function Login() {
  const { user, signIn } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const target = safe(params.get("redirect"));

  const [email, setEmail] = useState(USE_MOCK ? "admin@example.com" : "");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={target} replace />;

  async function submit(e) {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      const u = await signIn(email.trim(), password, remember);
      toast(`Welcome back, ${u.name}.`);
      nav(target, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-navy-950 px-4">
      <div className="w-full max-w-[370px]">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo size={40} />
          <h1 className="mt-3 text-lg font-semibold text-white">{HOSPITAL.name}</h1>
          <p className="text-xs text-slate-400">{HOSPITAL.product}</p>
        </div>

        <form onSubmit={submit} className="rounded-xl bg-white p-6 shadow-xl">
          <h2 className="text-base font-semibold text-slate-900">Sign in</h2>
          <p className="mt-1 text-sm text-slate-500">Use your hospital account to continue.</p>

          <div className="mt-5 space-y-4">
            <Field label="Email">
              <input type="email" autoComplete="username" required className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Password">
              <input type="password" autoComplete="current-password" required className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
              Remember me for 7 days
            </label>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <Button type="submit" variant="primary" disabled={busy} className="w-full">{busy ? "Signing in…" : "Sign in"}</Button>
          </div>
        </form>

        {USE_MOCK && <p className="mt-4 text-center text-xs text-slate-500">Demo mode: any email and password will sign you in.</p>}
      </div>
    </div>
  );
}
