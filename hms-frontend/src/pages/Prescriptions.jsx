import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { useResource } from "../lib/useResource";
import { HOSPITAL } from "../config";
import { fmtDate } from "../lib/fmt";
import { ActionBtn, Badge, Button, DataTable, Field, Filters, IdCell, KV, Modal, PageHeader, Select, inputCls } from "../components/ui";

const line = (i) => `${i.name} ${i.dose} · ${i.frequency} · ${i.days} days`;

export default function Prescriptions() {
  const { items, loading, error } = useResource("prescriptions");
  const loc = useLocation();
  const [q, setQ] = useState("");
  const [patient, setPatient] = useState("");
  const [doctor, setDoctor] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [openId, setOpenId] = useState(loc.state?.open ?? null);

  useEffect(() => { if (loc.state?.open) setOpenId(loc.state.open); }, [loc.state]);

  const patients = useMemo(() => [...new Set(items.map((r) => r.patient))].sort(), [items]);
  const doctors = useMemo(() => [...new Set(items.map((r) => r.doctor))].sort(), [items]);

  const rows = useMemo(() => items.filter((r) =>
    (!patient || r.patient === patient) && (!doctor || r.doctor === doctor) && (!status || r.status === status) &&
    (!from || r.date >= from) && (!to || r.date <= to) &&
    (!q || `${r.code} ${r.patient} ${r.diagnosis}`.toLowerCase().includes(q.toLowerCase()))), [items, q, patient, doctor, status, from, to]);

  const open = items.find((r) => r.id === openId);

  const columns = [
    { key: "code", label: "Prescription ID", render: (r) => <span className="font-mono text-[11px] text-slate-500">{r.code}</span> },
    { key: "date", label: "Date", sortable: true, render: (r) => <span className="font-semibold text-blue-700">{fmtDate(r.date)}</span> },
    { key: "patient", label: "Patient", sortable: true, render: (r) => <IdCell name={r.patient} code={r.patient_code} /> },
    { key: "doctor", label: "Doctor", sortable: true },
    { key: "items", label: "Medicines", render: (r) => (
      <ul className="space-y-0.5 text-xs">{r.items.map((i, n) => <li key={n}><span className="font-semibold text-slate-900">{i.name}</span> <span className="text-slate-500">{i.dose} · {i.frequency} · {i.days} days</span></li>)}</ul>) },
    { key: "status", label: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "actions", label: "Actions", render: (r) => <ActionBtn onClick={() => setOpenId(r.id)}>View</ActionBtn> },
  ];

  return (
    <>
      <PageHeader title="Prescriptions" subtitle={`${items.length} prescription(s)`} />
      <Filters>
        <Field label="Search" className="min-w-52 flex-1"><input className={inputCls} placeholder="Prescription ID, patient or diagnosis…" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <Field label="Patient" className="w-44"><Select value={patient} onChange={setPatient} placeholder="All patients" options={patients} /></Field>
        <Field label="Doctor" className="w-44"><Select value={doctor} onChange={setDoctor} placeholder="All doctors" options={doctors} /></Field>
        <Field label="Status" className="w-36"><Select value={status} onChange={setStatus} placeholder="All statuses" options={["issued", "dispensed", "cancelled"]} /></Field>
        <Field label="Issued from" className="w-40"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="Issued to" className="w-40"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <Button className="border-transparent bg-transparent" onClick={() => { setQ(""); setPatient(""); setDoctor(""); setStatus(""); setFrom(""); setTo(""); }}>Clear</Button>
      </Filters>
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      <DataTable columns={columns} rows={rows} loading={loading} empty="No prescriptions match your filters." />

      {open && (
        <Modal title={`Prescription ${open.code}`} wide onClose={() => setOpenId(null)}
          footer={<><Button onClick={() => window.print()}>Print</Button><Button variant="primary" onClick={() => setOpenId(null)}>Close</Button></>}>
          <div className="print-area">
            <p className="mb-3 text-sm font-semibold text-slate-900">{HOSPITAL.name}</p>
            <dl className="grid grid-cols-2 gap-4">
              <KV label="Patient">{open.patient} <span className="font-mono text-[10px] font-normal text-slate-500">{open.patient_code}</span></KV>
              <KV label="Doctor">{open.doctor}</KV>
              <KV label="Issued">{fmtDate(open.date)}</KV>
              <div><dt className="text-xs text-slate-500">Status</dt><dd className="mt-1"><Badge status={open.status} /></dd></div>
              <KV label="Diagnosis">{open.diagnosis}</KV>
            </dl>
            <ul className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
              {open.items.map((i, n) => <li key={n} className="px-3 py-2">{line(i)}</li>)}
            </ul>
          </div>
        </Modal>
      )}
    </>
  );
}
