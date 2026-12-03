import { useMemo, useState } from "react";
import { useResource } from "../lib/useResource";
import { ActionBtn, Badge, Button, DataTable, DetailModal, EntityModal, Field, Filters, IdCell, PageHeader, Select, inputCls } from "../components/ui";

const FIELDS = [
  { name: "name", label: "Department name", required: true },
  { name: "code", label: "Code", required: true },
  { name: "description", label: "Description", type: "textarea", full: true },
];

export default function Departments() {
  const { items, loading, error, add, save } = useResource("departments");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [modal, setModal] = useState(null); // {mode, row}

  const rows = useMemo(() => items.filter((d) =>
    (!status || d.status === status) &&
    (!q || `${d.name} ${d.code} ${d.description}`.toLowerCase().includes(q.toLowerCase()))), [items, q, status]);

  const columns = [
    { key: "name", label: "Department", sortable: true, render: (r) => <IdCell name={r.name} code={r.code} /> },
    { key: "description", label: "Description" },
    { key: "head_doctor", label: "Head doctor" },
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
      <PageHeader title="Departments" subtitle={`${items.length} department(s)`} actions={<Button variant="primary" onClick={() => setModal({ mode: "add" })}>+ Add department</Button>} />
      <Filters>
        <Field label="Search" className="min-w-64 flex-1"><input className={inputCls} placeholder="Name, code or description…" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <Field label="Status" className="w-40"><Select value={status} onChange={setStatus} placeholder="All statuses" options={["active", "inactive"]} /></Field>
        <Button variant="secondary" className="border-transparent bg-transparent" onClick={() => { setQ(""); setStatus(""); }}>Clear</Button>
      </Filters>
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      <DataTable columns={columns} rows={rows} loading={loading} pageSize={9} empty="No departments match your search." />

      {modal?.mode === "view" && <DetailModal title={modal.row.name} onClose={() => setModal(null)}
        rows={[["Code", modal.row.code], ["Status", modal.row.status], ["Head doctor", modal.row.head_doctor], ["Description", modal.row.description]]} />}
      {modal?.mode === "add" && <EntityModal title="Add department" fields={FIELDS} onClose={() => setModal(null)} onSave={(v) => add({ ...v, status: "active", head_doctor: "" })} />}
      {modal?.mode === "edit" && <EntityModal title="Edit department" fields={FIELDS} initial={modal.row} onClose={() => setModal(null)} onSave={(v) => save(modal.row.id, v)} />}
    </>
  );
}
