import { useState } from "react";
import * as api from "../api";
import { Button, Card, Field, PageHeader, inputCls, useToast } from "../components/ui";

export default function ChangePassword() {
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (next.length < 8) return setError("New password must be at least 8 characters.");
    if (next !== confirm) return setError("The new passwords do not match.");
    if (next === current) return setError("Choose a password different from the current one.");
    setError(""); setBusy(true);
    try {
      await api.changePassword(current, next);
      toast("Password changed.");
      setCurrent(""); setNext(""); setConfirm("");
    } catch (err) { setError(err.message); }
    setBusy(false);
  }

  return (
    <>
      <PageHeader title="Change password" subtitle="Use at least 8 characters." />
      <Card className="max-w-md" bodyClass="p-5">
        <form onSubmit={submit} className="space-y-4">
          <Field label="Current password"><input type="password" autoComplete="current-password" required className={inputCls} value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
          <Field label="New password"><input type="password" autoComplete="new-password" required className={inputCls} value={next} onChange={(e) => setNext(e.target.value)} /></Field>
          <Field label="Confirm new password"><input type="password" autoComplete="new-password" required className={inputCls} value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <Button type="submit" variant="primary" disabled={busy}>{busy ? "Saving…" : "Change password"}</Button>
        </form>
      </Card>
    </>
  );
}
