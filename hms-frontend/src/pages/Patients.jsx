import { useMemo, useState } from "react";
import { useResource } from "../lib/useResource";
import { fmtDate } from "../lib/fmt";
import { ActionBtn, Badge, Button, DataTable, DetailModal, EntityModal, Field, Filters, NameLink, PageHeader, Select, inputCls } from "../components/ui";

const BLOOD = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];
const FIELDS = [
  { name: "name", label: "Full name", required: true, full: true },
  { name: "gender", label: "Gender", type: "select", options: ["Male", "Female"], required: true },
  { name: "dob", label: "Date of birth", type: "date", required: true },
  { name: "phone", label: "Phone", type: "tel", required: true },
  { name: "email", label: "Email", type: "email" },
  { name: "blood_group", label: "Blood group", type: "select", options: BLOOD },
];

export default function Patients() {
  const { items, loading, error, add, save } = useResource("patients");
  const [q, setQ] = useState("");
  const [gender, setGender] = useState("");
  const [blood, setBlood] = useState("");
  const [status, setStatus] = useState("");
  const [modal, setModal] = useState(null);

  const rows = useMemo(() => items.filter((p) =>
    (!gender || p.gender === gender) && (!blood || p.blood_group === blood) && (!status || p.status === status) &&
    (!q || `${p.code} ${p.name} ${p.phone} ${p.email}`.toLowerCase().includes(q.toLowerCase()))), [items, q, gender, blood, status]);

  const columns = [
    { key: "code", label: "Patient ID", render: (r) => <span className="font-mono text-[11px] text-slate-500">{r.code}</span> },
    { key: "name", label: "Name", sortable: true, render: (r) => <NameLink onClick={() => setModal({ mode: "view", row: r })}>{r.name}</NameLink> },
    { key: "gender", label: "Gender" },
    { key: "dob", label: "Date of birth", sortable: true, render: (r) => fmtDate(r.dob) },
    { key: "phone", label: "Phone" },
    { key: "blood_group", label: "Blood group" },
    { key: "status", label: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "actions", label: "Actions", render: (r) => (
      <div className="flex items-center">
        <ActionBtn onClick={() => setModal({ mode: "view", row: r })}>View</ActionBtn>
        <ActionBtn onClick={() => setModal({ mode: "edit", row: r })}>Edit</ActionBtn>
        <ActionBtn onClick={() => save(r.id, { status: r.status === "active" ? "inactive" : "active" })}>{r.status === "active" ? "Deactivate" : "Activate"}</ActionBtn>
      </div>) },
  ];

  return (
    <>
      <PageHeader title="Patients" subtitle={`${items.length} patient(s)`} actions={<Button variant="primary" onClick={() => setModal({ mode: "add" })}>+ Add patient</Button>} />
      <Filters>
        <Field label="Search" className="min-w-64 flex-1"><input className={inputCls} placeholder="Patient ID, name, phone or email…" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <Field label="Gender" className="w-36"><Select value={gender} onChange={setGender} placeholder="All genders" options={["Male", "Female"]} /></Field>
        <Field label="Blood group" className="w-36"><Select value={blood} onChange={setBlood} placeholder="All groups" options={BLOOD} /></Field>
        <Field label="Status" className="w-36"><Select value={status} onChange={setStatus} placeholder="All statuses" options={["active", "inactive"]} /></Field>
        <Button className="border-transparent bg-transparent" onClick={() => { setQ(""); setGender(""); setBlood(""); setStatus(""); }}>Clear</Button>
      </Filters>
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      <DataTable columns={columns} rows={rows} loading={loading} empty="No patients match your search." />

      {modal?.mode === "view" && <DetailModal title={modal.row.name} onClose={() => setModal(null)}
        rows={[["Patient ID", modal.row.code], ["Status", modal.row.status], ["Gender", modal.row.gender], ["Date of birth", fmtDate(modal.row.dob)],
          ["Phone", modal.row.phone], ["Email", modal.row.email], ["Blood group", modal.row.blood_group]]} />}
      {modal?.mode === "add" && <EntityModal title="Add patient" fields={FIELDS} onClose={() => setModal(null)}
        onSave={(v) => add({ ...v, status: "active", created_at: new Date().toISOString().slice(0, 10) })} />}
      {modal?.mode === "edit" && <EntityModal title="Edit patient" fields={FIELDS} initial={modal.row} onClose={() => setModal(null)} onSave={(v) => save(modal.row.id, v)} />}
    </>
  );
}
