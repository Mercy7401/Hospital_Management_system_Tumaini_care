import { useMemo, useState } from "react";
import { useResource } from "../lib/useResource";
import { ActionBtn, Badge, Button, DataTable, DetailModal, EntityModal, Field, Filters, PageHeader, Select, inputCls } from "../components/ui";

export default function Doctors() {
  const { items, loading, error, add, save } = useResource("doctors");
  const deps = useResource("departments");
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("");
  const [status, setStatus] = useState("");
  const [modal, setModal] = useState(null);

  const FIELDS = [
    { name: "name", label: "Full name (e.g. Dr. Jane Wanjiku)", required: true, full: true },
    { name: "department", label: "Department", type: "select", options: deps.items.map((d) => d.name), required: true },
    { name: "phone", label: "Phone", type: "tel" },
    { name: "email", label: "Email", type: "email", full: true },
  ];

  const rows = useMemo(() => items.filter((d) =>
    (!dept || d.department === dept) && (!status || d.status === status) &&
    (!q || `${d.name} ${d.email} ${d.phone}`.toLowerCase().includes(q.toLowerCase()))), [items, q, dept, status]);

  const columns = [
    { key: "name", label: "Doctor", sortable: true, render: (r) => <span className="text-sm font-semibold text-slate-900">{r.name}</span> },
    { key: "department", label: "Department", sortable: true },
    { key: "phone", label: "Phone" },
    { key: "email", label: "Email" },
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
      <PageHeader title="Doctors" subtitle={`${items.length} doctor(s)`} actions={<Button variant="primary" onClick={() => setModal({ mode: "add" })}>+ Add doctor</Button>} />
      <Filters>
        <Field label="Search" className="min-w-64 flex-1"><input className={inputCls} placeholder="Name, email or phone…" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <Field label="Department" className="w-48"><Select value={dept} onChange={setDept} placeholder="All departments" options={deps.items.map((d) => d.name)} /></Field>
        <Field label="Status" className="w-40"><Select value={status} onChange={setStatus} placeholder="All statuses" options={["active", "inactive"]} /></Field>
        <Button className="border-transparent bg-transparent" onClick={() => { setQ(""); setDept(""); setStatus(""); }}>Clear</Button>
      </Filters>
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      <DataTable columns={columns} rows={rows} loading={loading} empty="No doctors match your search." />

      {modal?.mode === "view" && <DetailModal title={modal.row.name} onClose={() => setModal(null)}
        rows={[["Department", modal.row.department], ["Status", modal.row.status], ["Phone", modal.row.phone], ["Email", modal.row.email]]} />}
      {modal?.mode === "add" && <EntityModal title="Add doctor" fields={FIELDS} onClose={() => setModal(null)}
        onSave={(v) => add({ ...v, status: "active", department_id: deps.items.find((d) => d.name === v.department)?.id })} />}
      {modal?.mode === "edit" && <EntityModal title="Edit doctor" fields={FIELDS} initial={modal.row} onClose={() => setModal(null)} onSave={(v) => save(modal.row.id, v)} />}
    </>
  );
}
