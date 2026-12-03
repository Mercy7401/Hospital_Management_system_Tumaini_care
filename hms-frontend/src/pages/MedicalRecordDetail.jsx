import { useNavigate, useParams } from "react-router-dom";
import { useResource } from "../lib/useResource";
import { bmi, fmtDate, fmtDateTime } from "../lib/fmt";
import { Badge, Button, Card, Empty, KV, PageHeader } from "../components/ui";

const Label = ({ children }) => <span className="block text-[11px] font-medium uppercase tracking-wide text-slate-500">{children}</span>;

export default function MedicalRecordDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { items, loading } = useResource("records");
  const r = items.find((x) => String(x.id) === id);

  if (loading) return <p className="text-sm text-slate-500">Loading…</p>;
  if (!r) return <Empty title="Record not found" />;

  const v = r.vitals;
  const b = bmi(Number(v.weight), Number(v.height));

  return (
    <>
      <PageHeader title={`Medical record ${r.code}`} subtitle={`${fmtDate(r.date)} · ${r.patient}`} actions={<Button onClick={() => nav(-1)}>← Back</Button>} />
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card title={<Label>Clinical information</Label>} bodyClass="p-5">
          <div className="space-y-5">
            <div><Label>Symptoms</Label><p className="mt-1 text-sm text-slate-800">{r.symptoms}</p></div>
            <hr className="border-slate-100" />
            <div>
              <Label>Vitals</Label>
              <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
                <KV label="Temperature">{v.temperature} <span className="text-xs font-normal text-slate-500">°C</span></KV>
                <KV label="Blood pressure">{v.blood_pressure} <span className="text-xs font-normal text-slate-500">mmHg</span></KV>
                <KV label="Heart rate">{v.heart_rate} <span className="text-xs font-normal text-slate-500">bpm</span></KV>
                <KV label="Respiratory rate">{v.respiratory_rate} <span className="text-xs font-normal text-slate-500">breaths/min</span></KV>
                <KV label="Oxygen saturation">{v.oxygen_saturation} <span className="text-xs font-normal text-slate-500">%</span></KV>
                <KV label="Weight">{v.weight} <span className="text-xs font-normal text-slate-500">kg</span></KV>
                <KV label="Height">{v.height} <span className="text-xs font-normal text-slate-500">cm</span></KV>
              </dl>
              {b && <div className="mt-4 rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-700">BMI <b>{b.value}</b> · {b.label} <span className="text-xs text-slate-400">(derived, not stored)</span></div>}
            </div>
            <hr className="border-slate-100" />
            <div><Label>Diagnosis</Label><p className="mt-1 text-sm text-slate-800">{r.diagnosis}</p></div>
            <hr className="border-slate-100" />
            <div><Label>Treatment</Label><p className="mt-1 text-sm text-slate-800">{r.treatment}</p></div>
            <hr className="border-slate-100" />
            <div>
              <Label>Notes</Label><p className="mt-1 text-sm text-slate-800">{r.notes}</p>
              <p className="mt-3 text-[11px] text-slate-400">Recorded {fmtDateTime(r.recorded_at)}</p>
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <Card title={<Label>Patient</Label>} bodyClass="p-5">
            <dl className="space-y-4">
              <KV label="Name">{r.patient} <span className="ml-1 font-mono text-[10px] font-normal text-slate-500">{r.patient_code}</span></KV>
              <KV label="Date of birth">{fmtDate(r.dob)}</KV>
              <KV label="Gender">{r.gender}</KV>
            </dl>
          </Card>
          <Card title={<Label>Visit</Label>} bodyClass="p-5">
            <dl className="space-y-4">
              <KV label="Record ID" mono>{r.code}</KV>
              <div><dt className="text-xs text-slate-500">Status</dt><dd className="mt-1"><Badge status={r.status} /></dd></div>
              <KV label="Doctor">{r.doctor}</KV>
              <KV label="Specialization">{r.specialization}</KV>
              <KV label="Visit date">{fmtDate(r.date)}</KV>
              <KV label="Follow-up date">{r.follow_up ? fmtDate(r.follow_up) : ""}</KV>
              <KV label="Appointment" mono>{r.appointment}</KV>
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}
