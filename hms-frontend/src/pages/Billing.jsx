import { useEffect, useMemo, useRef, useState } from "react";
import * as api from "../api";
import { useResource } from "../lib/useResource";
import { fmtDate, money, toMsisdn, validMsisdn } from "../lib/fmt";
import { ActionBtn, Badge, Button, DataTable, EntityModal, Field, Filters, IdCell, Modal, PageHeader, Select, StatCard, cx, inputCls, useToast } from "../components/ui";

const SERVICES = ["Consultation", "Laboratory tests", "Pharmacy", "X-ray", "Ultrasound scan", "Admission (per day)", "Minor procedure", "Maternity delivery"];

// M-Pesa STK Push dialog: send prompt -> wait for PIN -> poll until Safaricom's callback lands.
function PayModal({ invoice, onClose, onPaid }) {
  const balance = invoice.amount - invoice.paid;
  const [phone, setPhone] = useState(invoice.patient_phone || "");
  const [amount, setAmount] = useState(balance);
  const [state, setState] = useState("idle"); // idle | sending | waiting | success | failed
  const [msg, setMsg] = useState("");
  const [receipt, setReceipt] = useState("");
  const timer = useRef(null);
  const started = useRef(0);

  useEffect(() => () => clearInterval(timer.current), []);

  async function start() {
    const amt = Number(amount);
    if (!validMsisdn(phone)) { setMsg("Enter a Safaricom number such as 0712 345 678."); return; }
    if (!amt || amt < 1 || amt > balance) { setMsg(`Amount must be between 1 and ${balance}.`); return; }
    setMsg(""); setState("sending");
    try {
      const res = await api.payInvoice(invoice, toMsisdn(phone), amt);
      setState("waiting");
      setMsg(res.message || "Check your phone and enter your M-Pesa PIN.");
      started.current = Date.now();
      timer.current = setInterval(async () => {
        try {
          const s = await api.paymentStatus(res.payment_id);
          if (s.status === "success") { clearInterval(timer.current); setReceipt(s.receipt); setState("success"); onPaid(); }
          else if (s.status === "failed") { clearInterval(timer.current); setState("failed"); setMsg(s.message || "The payment was not completed."); }
          else if (Date.now() - started.current > 90000) { clearInterval(timer.current); setState("failed"); setMsg("No response from M-Pesa. If money left your account, check the Payments tab before trying again."); }
        } catch { /* keep polling */ }
      }, 3000);
    } catch (err) {
      setState("failed"); setMsg(err.message);
    }
  }

  const busy = state === "sending" || state === "waiting";

  return (
    <Modal title={`Pay ${invoice.code}`} onClose={busy ? () => {} : onClose}
      footer={state === "success"
        ? <Button variant="primary" onClick={onClose}>Done</Button>
        : <><Button disabled={busy} onClick={onClose}>Close</Button>
            <Button variant="success" disabled={busy} onClick={start}>{state === "failed" ? "Try again" : busy ? "Waiting…" : "Send M-Pesa request"}</Button></>}>
      <dl className="mb-4 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-sm">
        <div><dt className="text-xs text-slate-500">Patient</dt><dd className="font-semibold">{invoice.patient}</dd></div>
        <div><dt className="text-xs text-slate-500">Balance due</dt><dd className="font-semibold">{money(balance)}</dd></div>
      </dl>

      {state === "success" ? (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800" role="status">
          <p className="font-semibold">Payment received</p>
          <p className="mt-1">M-Pesa receipt <span className="font-mono font-semibold">{receipt}</span></p>
        </div>
      ) : (
        <div className="space-y-3">
          <Field label="M-Pesa phone number"><input inputMode="tel" disabled={busy} className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678" /></Field>
          <Field label="Amount (KES)"><input type="number" min="1" max={balance} disabled={busy} className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          {msg && <p role={state === "failed" ? "alert" : "status"} className={cx("text-sm", state === "failed" || state === "idle" ? "text-red-600" : "text-slate-600")}>{msg}</p>}
          {state === "waiting" && <p className="text-xs text-slate-500">Waiting for the customer to enter their PIN…</p>}
        </div>
      )}
    </Modal>
  );
}

export default function Billing() {
  const toast = useToast();
  const inv = useResource("invoices");
  const pays = useResource("payments");
  const pats = useResource("patients");
  const [tab, setTab] = useState("invoices");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [payFor, setPayFor] = useState(null);
  const [adding, setAdding] = useState(false);

  const month = new Date().toISOString().slice(0, 7);
  const stats = useMemo(() => ({
    outstanding: inv.items.reduce((s, i) => s + (i.amount - i.paid), 0),
    collected: pays.items.filter((p) => p.status === "success" && (p.date || "").startsWith(month)).reduce((s, p) => s + Number(p.amount), 0),
    paid: inv.items.filter((i) => i.status === "paid").length,
    unpaid: inv.items.filter((i) => i.status !== "paid").length,
  }), [inv.items, pays.items, month]);

  const invRows = useMemo(() => inv.items.filter((i) =>
    (!status || i.status === status) &&
    (!q || `${i.code} ${i.patient} ${i.description}`.toLowerCase().includes(q.toLowerCase()))), [inv.items, q, status]);
  const payRows = useMemo(() => pays.items.filter((p) =>
    !q || `${p.receipt} ${p.invoice_code} ${p.patient} ${p.phone}`.toLowerCase().includes(q.toLowerCase())), [pays.items, q]);

  const invColumns = [
    { key: "code", label: "Invoice", render: (r) => <span className="font-mono text-[11px] text-slate-500">{r.code}</span> },
    { key: "date", label: "Date", sortable: true, render: (r) => fmtDate(r.date) },
    { key: "patient", label: "Patient", sortable: true, render: (r) => <IdCell name={r.patient} code={r.patient_code} /> },
    { key: "description", label: "Description" },
    { key: "amount", label: "Amount", sortable: true, render: (r) => money(r.amount) },
    { key: "paid", label: "Paid", render: (r) => money(r.paid) },
    { key: "balance", label: "Balance", sortValue: (r) => r.amount - r.paid, sortable: true, render: (r) => <span className={r.amount - r.paid ? "font-semibold text-slate-900" : "text-slate-400"}>{money(r.amount - r.paid)}</span> },
    { key: "status", label: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "actions", label: "Actions", render: (r) => r.status === "paid"
      ? <span className="text-xs text-slate-400">Settled</span>
      : <Button size="sm" variant="success" onClick={() => setPayFor(r)}>Pay with M-Pesa</Button> },
  ];

  const payColumns = [
    { key: "receipt", label: "M-Pesa receipt", render: (r) => <span className="font-mono text-xs font-semibold text-slate-800">{r.receipt}</span> },
    { key: "date", label: "Date", sortable: true, render: (r) => fmtDate(r.date) },
    { key: "invoice_code", label: "Invoice", render: (r) => <span className="font-mono text-[11px] text-slate-500">{r.invoice_code}</span> },
    { key: "patient", label: "Patient", sortable: true },
    { key: "phone", label: "Phone" },
    { key: "amount", label: "Amount", sortable: true, render: (r) => money(r.amount) },
    { key: "status", label: "Status", render: (r) => <Badge status={r.status} /> },
  ];

  const FIELDS = [
    { name: "patient", label: "Patient", type: "select", options: pats.items.filter((p) => p.status === "active").map((p) => p.name), required: true, full: true },
    { name: "description", label: "Service", type: "select", options: SERVICES, required: true },
    { name: "amount", label: "Amount (KES)", type: "number", required: true },
  ];

  const refresh = async () => { await Promise.all([inv.reload(), pays.reload()]); };

  return (
    <>
      <PageHeader title="Billing" subtitle={`${inv.items.length} invoice(s)`} actions={<Button variant="primary" onClick={() => setAdding(true)}>+ New invoice</Button>} />

      <div className="mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Outstanding" value={money(stats.outstanding)} sub={`${stats.unpaid} unpaid or part-paid`} />
        <StatCard label="Collected this month" value={money(stats.collected)} />
        <StatCard label="Paid invoices" value={stats.paid} />
        <StatCard label="Payment method" value="M-Pesa" sub="STK Push to the customer's phone" />
      </div>

      <div className="mb-4 flex gap-1 border-b border-slate-200" role="tablist">
        {[["invoices", "Invoices"], ["payments", "M-Pesa payments"]].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)}
            className={cx("-mb-px border-b-2 px-4 py-2 text-sm font-medium", tab === k ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-800")}>{l}</button>
        ))}
      </div>

      <Filters>
        <Field label="Search" className="min-w-64 flex-1">
          <input className={inputCls} placeholder={tab === "invoices" ? "Invoice, patient or service…" : "Receipt, invoice, patient or phone…"} value={q} onChange={(e) => setQ(e.target.value)} />
        </Field>
        {tab === "invoices" && <Field label="Status" className="w-40"><Select value={status} onChange={setStatus} placeholder="All statuses" options={["unpaid", "partial", "paid"]} /></Field>}
        <Button className="border-transparent bg-transparent" onClick={() => { setQ(""); setStatus(""); }}>Clear</Button>
      </Filters>

      {tab === "invoices"
        ? <DataTable columns={invColumns} rows={invRows} loading={inv.loading} empty="No invoices match your filters." />
        : <DataTable columns={payColumns} rows={payRows} loading={pays.loading} empty="No payments yet." />}

      {payFor && <PayModal invoice={payFor} onClose={() => setPayFor(null)} onPaid={() => { refresh(); toast("Payment recorded."); }} />}
      {adding && (
        <EntityModal title="New invoice" fields={FIELDS} onClose={() => setAdding(false)}
          onSave={(v) => {
            const p = pats.items.find((x) => x.name === v.patient);
            return inv.add({ ...v, amount: Number(v.amount), paid: 0, status: "unpaid", date: new Date().toISOString().slice(0, 10), patient_code: p?.code || "", patient_phone: p?.phone || "" });
          }} />
      )}
    </>
  );
}
