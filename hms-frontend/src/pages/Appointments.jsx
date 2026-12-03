import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useResource } from "../lib/useResource";
import { fmtDate, toISO, todayISO } from "../lib/fmt";
import { ActionBtn, Badge, Button, DataTable, EntityModal, Field, Filters, IdCell, PageHeader, Select, cx, inputCls } from "../components/ui";

const STATUSES = ["scheduled", "confirmed", "completed", "cancelled", "no_show"];
const CHANGES = [["confirmed", "Confirm"], ["completed", "Complete"], ["cancelled", "Cancel"], ["no_show", "Mark no-show"]];

function CalendarView({ rows, onOpen }) {
  const [m, setM] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const byDay = useMemo(() => {
    const map = {};
    rows.forEach((r) => { (map[r.date] ||= []).push(r); });
    return map;
  }, [rows]);
  const lead = m.getDay();
  const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const today = todayISO();

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <Button size="sm" onClick={() => setM(new Date(m.getFullYear(), m.getMonth() - 1, 1))}>Previous</Button>
        <div className="text-sm font-semibold text-slate-900">{m.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</div>
        <Button size="sm" onClick={() => setM(new Date(m.getFullYear(), m.getMonth() + 1, 1))}>Next</Button>
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[760px] grid-cols-7 text-xs">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="px-2 py-2 font-medium text-slate-500">{d}</div>)}
          {cells.map((day, i) => {
            const iso = day ? toISO(new Date(m.getFullYear(), m.getMonth(), day)) : "";
            const list = (byDay[iso] || []).sort((a, b) => (a.time > b.time ? 1 : -1));
            return (
              <div key={i} className={cx("min-h-24 border-t border-l border-slate-100 p-1.5", !day && "bg-slate-50")}>
                {day && <div className={cx("mb-1 inline-grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px]", iso === today ? "bg-blue-600 font-semibold text-white" : "text-slate-500")}>{day}</div>}
                {list.slice(0, 3).map((a) => (
                  <button key={a.id} type="button" onClick={() => onOpen(a)} className="mb-0.5 block w-full truncate rounded bg-blue-50 px-1.5 py-0.5 text-left text-[10px] text-blue-800 hover:bg-blue-100">
                    {a.time} {a.patient.split(" ")[0]}
                  </button>
                ))}
                {list.length > 3 && <div className="px-1 text-[10px] text-slate-500">+{list.length - 3} more</div>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function Appointments() {
  const nav = useNavigate();
  const { items, loading, error, add, save } = useResource("appointments");
  const pats = useResource("patients");
  const deps = useResource("departments");
  const docs = useResource("doctors");

  const [view, setView] = useState("list");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [dept, setDept] = useState("");
  const [doctor, setDoctor] = useState("");
  const [date, setDate] = useState("");
  const [todayOnly, setTodayOnly] = useState(false);
  const [modal, setModal] = useState(null);

  const FIELDS = [
    { name: "patient", label: "Patient", type: "select", options: pats.items.filter((p) => p.status === "active").map((p) => p.name), required: true, full: true },
    { name: "department", label: "Department", type: "select", options: deps.items.map((d) => d.name), required: true },
    { name: "doctor", label: "Doctor", type: "select", options: docs.items.map((d) => d.name), required: true },
    { name: "date", label: "Date", type: "date", required: true },
    { name: "time", label: "Time", type: "time", required: true },
    { name: "reason", label: "Reason for visit", full: true },
  ];

  const rows = useMemo(() => items.filter((a) =>
    (!status || a.status === status) && (!dept || a.department === dept) && (!doctor || a.doctor === doctor) &&
    (!date || a.date === date) && (!todayOnly || a.date === todayISO()) &&
    (!q || `${a.code} ${a.patient} ${a.doctor}`.toLowerCase().includes(q.toLowerCase()))), [items, q, status, dept, doctor, date, todayOnly]);

  const withPatientCode = (v) => ({ ...v, patient_code: pats.items.find((p) => p.name === v.patient)?.code || "" });

  const columns = [
    { key: "code", label: "Appointment ID", render: (r) => <span className="font-mono text-[11px] text-slate-500">{r.code}</span> },
    { key: "date", label: "Date", sortable: true, render: (r) => <span className="font-semibold text-blue-700">{fmtDate(r.date)}</span> },
    { key: "time", label: "Time", sortable: true, render: (r) => <span className="font-mono text-xs">{r.time}</span> },
    { key: "patient", label: "Patient", sortable: true, render: (r) => <IdCell name={r.patient} code={r.patient_code} /> },
    { key: "doctor", label: "Doctor", sortable: true },
    { key: "department", label: "Department" },
    { key: "reason", label: "Reason" },
    { key: "status", label: "Status", render: (r) => <Badge status={r.status} /> },
    { key: "actions", label: "Actions", render: (r) => (
      <div className="flex items-center gap-1">
        <ActionBtn onClick={() => nav(`/admin/appointments/${r.id}`)}>View</ActionBtn>
        <ActionBtn onClick={() => setModal({ mode: "edit", row: r })}>Edit</ActionBtn>
        <select aria-label={`Change status for ${r.code}`} value="" onChange={(e) => e.target.value && save(r.id, { status: e.target.value })}
          className="rounded-md border border-slate-300 bg-white px-1.5 py-1 text-xs text-slate-600">
          <option value="">Change…</option>
          {CHANGES.filter(([v]) => v !== r.status).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>) },
  ];

  return (
    <>
      <PageHeader title="Appointments" subtitle={`${items.length} appointment(s)`} actions={<>
        <div className="flex rounded-md border border-slate-300 bg-white p-0.5 text-xs font-medium" role="group" aria-label="View">
          {["list", "calendar"].map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
              className={cx("rounded px-3 py-1.5 capitalize", view === v ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-50")}>{v}</button>
          ))}
        </div>
        <Button variant="primary" onClick={() => setModal({ mode: "add" })}>+ Book appointment</Button>
      </>} />

      <Filters>
        <Field label="Search" className="min-w-56 flex-1"><input className={inputCls} placeholder="Appointment ID, patient or doctor…" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <Field label="Status" className="w-40"><Select value={status} onChange={setStatus} placeholder="All statuses" options={STATUSES.map((s) => ({ value: s, label: s.replace("_", " ") }))} /></Field>
        <Field label="Department" className="w-44"><Select value={dept} onChange={setDept} placeholder="All departments" options={deps.items.map((d) => d.name)} /></Field>
        <Field label="Doctor" className="w-44"><Select value={doctor} onChange={setDoctor} placeholder="All doctors" options={docs.items.map((d) => d.name)} /></Field>
        <Field label="Date" className="w-40"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <label className="flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-600">
          <input type="checkbox" checked={todayOnly} onChange={(e) => setTodayOnly(e.target.checked)} /> Today only
        </label>
        <Button className="border-transparent bg-transparent" onClick={() => { setQ(""); setStatus(""); setDept(""); setDoctor(""); setDate(""); setTodayOnly(false); }}>Clear</Button>
      </Filters>
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}

      {view === "list"
        ? <DataTable columns={columns} rows={rows} loading={loading} empty="No appointments match your filters." />
        : <CalendarView rows={rows} onOpen={(a) => nav(`/admin/appointments/${a.id}`)} />}

      {modal?.mode === "add" && <EntityModal title="Book appointment" fields={FIELDS} onClose={() => setModal(null)}
        onSave={(v) => add({ ...withPatientCode(v), status: "scheduled", booked_at: new Date().toISOString() })} />}
      {modal?.mode === "edit" && <EntityModal title="Edit appointment" fields={FIELDS} initial={modal.row} onClose={() => setModal(null)}
        onSave={(v) => save(modal.row.id, withPatientCode(v))} />}
    </>
  );
}
