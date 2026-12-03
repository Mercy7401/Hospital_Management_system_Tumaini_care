import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useResource } from "../lib/useResource";
import { fmtDate } from "../lib/fmt";
import { ActionBtn, Badge, Button, DataTable, Field, Filters, IdCell, PageHeader, Select, inputCls } from "../components/ui";

export default function MedicalRecords() {
  const nav = useNavigate();
  const { items, loading, error } = useResource("records");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [doctor, setDoctor] = useState("");

  const doctors = useMemo(() => [...new Set(items.map((r) => r.doctor))].sort(), [items]);
  const rows = useMemo(() => items.filter((r) =>
    (!status || r.status === status) && (!doctor || r.doctor === doctor) &&
    (!q || `${r.code} ${r.patient} ${r.diagnosis}`.toLowerCase().includes(q.toLowerCase()))), [items, q, status, doctor]);

  const columns = [
    { key: "code", label: "Record ID", render: (r) => <span className="font-mono text-[11px] text-slate-500">{r.code}</span> },
    { key: "date", label: "Date", sortable: true, render: (r) => <span className="font-semibold text-blue-700">{fmtDate(r.date)}</span> },
    { key: "patient", label: "Patient", sortable: true, render: (r) => <IdCell name={r.patient} code={r.patient_code} /> },
    { key: "doctor", label: "Doctor", sortable: true },
    { key: "diagnosis", label: "Diagnosis" },
    { key: "status", label: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "actions", label: "Actions", render: (r) => <ActionBtn onClick={() => nav(`/admin/medical-records/${r.id}`)}>View</ActionBtn> },
  ];

  return (
    <>
      <PageHeader title="Medical Records" subtitle={`${items.length} record(s)`} />
      <Filters>
        <Field label="Search" className="min-w-64 flex-1"><input className={inputCls} placeholder="Record ID, patient or diagnosis…" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <Field label="Doctor" className="w-48"><Select value={doctor} onChange={setDoctor} placeholder="All doctors" options={doctors} /></Field>
        <Field label="Status" className="w-40"><Select value={status} onChange={setStatus} placeholder="All statuses" options={["active", "archived"]} /></Field>
        <Button className="border-transparent bg-transparent" onClick={() => { setQ(""); setStatus(""); setDoctor(""); }}>Clear</Button>
      </Filters>
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      <DataTable columns={columns} rows={rows} loading={loading} empty="No records match your filters." />
    </>
  );
}
