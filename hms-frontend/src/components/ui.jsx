import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export const cx = (...a) => a.filter(Boolean).join(" ");

// ---------- status badges ----------
const TONES = {
  scheduled: "bg-blue-100 text-blue-700",
  issued: "bg-blue-100 text-blue-700",
  confirmed: "bg-green-100 text-green-700",
  active: "bg-green-100 text-green-700",
  paid: "bg-green-100 text-green-700",
  success: "bg-green-100 text-green-700",
  dispensed: "bg-green-100 text-green-700",
  completed: "bg-amber-100 text-amber-700",
  partial: "bg-amber-100 text-amber-700",
  pending: "bg-amber-100 text-amber-700",
  cancelled: "bg-red-100 text-red-700",
  unpaid: "bg-red-100 text-red-700",
  failed: "bg-red-100 text-red-700",
  no_show: "bg-purple-100 text-purple-700",
  inactive: "bg-slate-100 text-slate-600",
  archived: "bg-slate-100 text-slate-600",
};
export const statusLabel = (s) => {
  const t = String(s || "").replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
};
export function Badge({ status }) {
  return (
    <span className={cx("inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium", TONES[status] || "bg-slate-100 text-slate-600")}>
      {statusLabel(status)}
    </span>
  );
}

// ---------- buttons & form controls ----------
const BTN = {
  primary: "bg-blue-600 text-white hover:bg-blue-700 border-transparent",
  secondary: "bg-white text-slate-700 border-slate-300 hover:bg-slate-50",
  danger: "bg-red-600 text-white hover:bg-red-700 border-transparent",
  success: "bg-green-600 text-white hover:bg-green-700 border-transparent",
};
export function Button({ variant = "secondary", size = "md", className, ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        "inline-flex items-center justify-center rounded-md border font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-2 text-sm",
        BTN[variant],
        className
      )}
    />
  );
}

export const inputCls =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20";

export function Field({ label, children, className }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1 block text-xs font-medium text-slate-700">{label}</span>
      {children}
    </label>
  );
}

export function Select({ value, onChange, options, placeholder, className }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={cx(inputCls, className)}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((o) => {
        const v = typeof o === "string" ? o : o.value;
        const l = typeof o === "string" ? o : o.label;
        return <option key={v} value={v}>{l}</option>;
      })}
    </select>
  );
}

// ---------- layout pieces ----------
export function Card({ title, actions, className, bodyClass = "p-4", children }) {
  return (
    <section className={cx("rounded-xl border border-slate-200 bg-white", className)}>
      {(title || actions) && (
        <header className="flex items-center justify-between px-4 pt-4">
          <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
          {actions}
        </header>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, sub }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-2 text-2xl font-semibold text-slate-900">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-slate-500">{sub}</div>}
    </div>
  );
}

export function KV({ label, children, mono }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={cx("mt-0.5 text-sm font-semibold text-slate-900", mono && "font-mono text-xs")}>{children || "—"}</dd>
    </div>
  );
}

export function Filters({ children }) {
  return <div className="mb-4 flex flex-wrap items-end gap-3">{children}</div>;
}

export function Empty({ title, hint }) {
  return (
    <div className="grid place-items-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.5" aria-hidden="true">
        <path d="M3 13l3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z" /><path d="M3 13h5l1 3h6l1-3h5" />
      </svg>
      <p className="mt-2 text-sm font-medium text-slate-600">{title}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export const ActionBtn = ({ className, ...p }) => (
  <button type="button" {...p} className={cx("rounded px-1.5 py-1 text-xs text-slate-600 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600", className)} />
);

export const NameLink = ({ className, ...p }) => (
  <button type="button" {...p} className={cx("text-left text-sm font-semibold text-blue-700 hover:underline", className)} />
);

export function IdCell({ name, code }) {
  return (
    <div>
      <div className="text-sm font-semibold text-slate-900">{name}</div>
      <div className="font-mono text-[10px] text-slate-500">{code}</div>
    </div>
  );
}

// ---------- data table with sorting + pagination ----------
export function DataTable({ columns, rows, pageSize = 10, empty = "Nothing to show", loading }) {
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState(null);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    const get = col.sortValue || ((r) => r[col.key]);
    return [...rows].sort((a, b) => {
      const x = get(a), y = get(b);
      return (x > y ? 1 : x < y ? -1 : 0) * (sort.dir === "asc" ? 1 : -1);
    });
  }, [rows, sort, columns]);

  useEffect(() => { setPage(1); }, [rows.length]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const cur = Math.min(page, pages);
  const slice = sorted.slice((cur - 1) * pageSize, cur * pageSize);

  const toggle = (key) =>
    setSort((s) => (s?.key === key ? (s.dir === "asc" ? { key, dir: "desc" } : null) : { key, dir: "asc" }));

  if (loading) return <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Loading…</div>;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              {columns.map((c) => (
                <th key={c.key} className={cx("px-4 py-3", c.className)}>
                  {c.sortable ? (
                    <button type="button" onClick={() => toggle(c.key)} className="inline-flex items-center gap-1 uppercase hover:text-slate-800">
                      {c.label}
                      <span aria-hidden="true" className="text-[9px]">{sort?.key === c.key ? (sort.dir === "asc" ? "▲" : "▼") : "↕"}</span>
                    </button>
                  ) : c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.length === 0 && (
              <tr><td colSpan={columns.length} className="px-4 py-10 text-center text-sm text-slate-500">{empty}</td></tr>
            )}
            {slice.map((r, i) => (
              <tr key={r.id ?? i} className="border-t border-slate-100 hover:bg-slate-50">
                {columns.map((c) => (
                  <td key={c.key} className={cx("px-4 py-3 align-middle text-slate-700", c.className)}>
                    {c.render ? c.render(r) : r[c.key] || "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
        <span>Page {cur} of {pages} - {rows.length} result(s)</span>
        <div className="flex items-center gap-1">
          <button type="button" disabled={cur === 1} onClick={() => setPage(cur - 1)} className="rounded px-2 py-1 hover:bg-slate-100 disabled:opacity-40">Prev</button>
          {Array.from({ length: Math.min(pages, 7) }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" onClick={() => setPage(n)} aria-current={n === cur ? "page" : undefined}
              className={cx("h-6 min-w-6 rounded px-1.5", n === cur ? "bg-blue-600 text-white" : "hover:bg-slate-100")}>{n}</button>
          ))}
          <button type="button" disabled={cur === pages} onClick={() => setPage(cur + 1)} className="rounded px-2 py-1 hover:bg-slate-100 disabled:opacity-40">Next</button>
        </div>
      </div>
    </div>
  );
}

// ---------- modal ----------
export function Modal({ title, onClose, children, footer, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title}
        className={cx("max-h-[90vh] w-full overflow-y-auto rounded-xl bg-white shadow-xl", wide ? "max-w-2xl" : "max-w-md")}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-slate-500 hover:bg-slate-100">✕</button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

// Generic add/edit form. fields: [{ name, label, type, options, required, full }]
export function EntityModal({ title, fields, initial = {}, onSave, onClose }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, initial[f.name] ?? ""])));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const missing = fields.find((f) => f.required && !String(values[f.name]).trim());
    if (missing) return setError(`${missing.label} is required.`);
    setBusy(true);
    try { await onSave(values); onClose(); }
    catch { setError("Could not save. Please try again."); setBusy(false); }
  }

  return (
    <Modal title={title} onClose={onClose} wide
      footer={<>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={busy} onClick={submit}>{busy ? "Saving…" : "Save"}</Button>
      </>}>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        {fields.map((f) => (
          <Field key={f.name} label={f.label + (f.required ? " *" : "")} className={f.full ? "sm:col-span-2" : ""}>
            {f.type === "select" ? (
              <Select value={values[f.name]} placeholder="Select…" options={f.options}
                onChange={(v) => setValues({ ...values, [f.name]: v })} />
            ) : f.type === "textarea" ? (
              <textarea rows={3} className={inputCls} value={values[f.name]} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} />
            ) : (
              <input type={f.type || "text"} className={inputCls} value={values[f.name]} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} />
            )}
          </Field>
        ))}
        {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
      </form>
    </Modal>
  );
}

export function DetailModal({ title, rows, onClose }) {
  return (
    <Modal title={title} onClose={onClose} footer={<Button onClick={onClose}>Close</Button>}>
      <dl className="grid grid-cols-2 gap-4">
        {rows.map(([k, v]) => <KV key={k} label={k}>{v}</KV>)}
      </dl>
    </Modal>
  );
}

// ---------- toast ----------
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const show = useCallback((message, tone = "success") => setToast({ message, tone, id: Date.now() }), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <ToastCtx.Provider value={show}>
      {children}
      {toast && (
        <div role="status" className={cx(
          "fixed bottom-5 right-5 z-[60] flex items-center gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg",
          toast.tone === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-800")}>
          {toast.message}
          <button type="button" aria-label="Dismiss" onClick={() => setToast(null)} className="opacity-60 hover:opacity-100">✕</button>
        </div>
      )}
    </ToastCtx.Provider>
  );
}
