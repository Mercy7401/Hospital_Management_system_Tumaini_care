import { Link, useNavigate, useParams } from "react-router-dom";
import { useResource } from "../lib/useResource";
import { HOSPITAL } from "../config";
import { fmtDate, fmtDateTime, todayISO } from "../lib/fmt";
import { Badge, Button, Card, Empty, KV, PageHeader, useToast } from "../components/ui";

const NOTE = {
  scheduled: "This appointment still holds its slot.",
  confirmed: "This appointment is confirmed.",
  completed: "This visit is complete.",
  cancelled: "This appointment was cancelled and its slot is free.",
  no_show: "The patient did not attend.",
};

export default function AppointmentDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { items, loading, save } = useResource("appointments");
  const recs = useResource("records");
  const docs = useResource("doctors");

  const a = items.find((x) => String(x.id) === id);
  if (loading) return <p className="text-sm text-slate-500">Loading…</p>;
  if (!a) return <Empty title="Appointment not found" hint="It may have been removed." />;

  const record = recs.items.find((r) => r.appointment === a.code);
  const specialization = docs.items.find((d) => d.name === a.doctor)?.department || a.department;
  const open = a.status === "scheduled" || a.status === "confirmed";
  const change = async (status, msg) => { await save(a.id, { status }); toast(msg); };

  return (
    <>
      <PageHeader title={`Appointment ${a.code}`} subtitle={`${fmtDate(a.date)} · ${a.time}`}
        actions={<Button onClick={() => nav("/admin/appointments")}>← Back</Button>} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-3 text-sm text-slate-600"><Badge status={a.status} />{NOTE[a.status]}</div>
        {open && (
          <div className="flex gap-2">
            {a.status === "scheduled" && <Button size="sm" variant="primary" onClick={() => change("confirmed", "Appointment confirmed.")}>Confirm</Button>}
            <Button size="sm" variant="danger" onClick={() => change("cancelled", "Appointment cancelled.")}>Cancel</Button>
            <Button size="sm" onClick={() => change("no_show", "Marked as no-show.")}>Mark no-show</Button>
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card title={<span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Appointment</span>}>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
            <KV label="Patient">{a.patient} <span className="ml-1 font-mono text-[10px] font-normal text-slate-500">{a.patient_code}</span></KV>
            <KV label="Doctor">{a.doctor}</KV>
            <KV label="Department">{a.department}</KV>
            <KV label="Date">{fmtDate(a.date)}</KV>
            <KV label="Time"><span className="font-mono">{a.time}</span></KV>
            <KV label="Reason for visit">{a.reason}</KV>
            <KV label="Booked">{fmtDateTime(a.booked_at)}</KV>
            <KV label="Last updated">{fmtDateTime(a.updated_at || a.booked_at)}</KV>
          </dl>
        </Card>

        <Card title={<span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Medical record</span>}>
          {record ? (
            <div className="text-sm text-slate-600">
              <p className="font-semibold text-slate-900">{record.diagnosis}</p>
              <p className="mt-1">{record.treatment}</p>
              <Link to={`/admin/medical-records/${record.id}`} className="mt-3 inline-block text-sm font-medium text-blue-700 hover:underline">Open {record.code}</Link>
            </div>
          ) : (
            <>
              <p className="text-sm text-slate-500">This visit has not been documented yet. The doctor records the findings, then completes the appointment.</p>
              {a.date > todayISO() && <p className="mt-3 text-xs text-slate-400">Only a visit dated today or earlier can be documented.</p>}
            </>
          )}
        </Card>
      </div>

      <div className="no-print mt-6 flex justify-end"><Button size="sm" onClick={() => window.print()}>Print slip</Button></div>

      <section className="print-area mt-3 rounded-xl border border-slate-200 bg-white p-6" aria-label="Appointment slip">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-base font-semibold text-slate-900">{HOSPITAL.name}</div>
            <div className="text-xs text-slate-500">Appointment slip</div>
          </div>
          <div className="text-right">
            <div className="font-mono text-xs font-semibold text-slate-800">{a.code}</div>
            <div className="mt-1"><Badge status={a.status} /></div>
          </div>
        </div>
        <hr className="my-4 border-slate-100" />
        <dl className="grid grid-cols-2 gap-5">
          <KV label="Patient">{a.patient}<div className="font-mono text-[10px] font-normal text-slate-500">{a.patient_code}</div></KV>
          <KV label="Consultant">{a.doctor}<div className="text-xs font-normal text-slate-500">{specialization}</div></KV>
          <KV label="Date and time">{fmtDate(a.date)}, {a.time}</KV>
          <KV label="Reason for visit">{a.reason}</KV>
        </dl>
        <p className="mt-5 border-t border-dashed border-slate-200 pt-3 text-center text-[11px] text-slate-500">
          Please arrive 10 minutes before your appointment and bring any previous reports.
        </p>
      </section>
    </>
  );
}
