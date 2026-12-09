import { useCallback, useEffect, useMemo, useState } from "react";
import * as api from "../api";
import { fmtDate, money } from "../lib/fmt";
import { ActionBtn, Badge, Button, DataTable, Field, IdCell, Modal, PageHeader, Select, inputCls } from "../components/ui";

const WARD_TYPES = ["general", "icu", "maternity", "pediatric", "surgical", "emergency", "isolation"];
const BED_TYPES = ["standard", "private", "icu", "isolation"];
const BED_STATUSES = ["available", "reserved", "cleaning", "maintenance"]; // "occupied" is only set by admitting a patient
const CHIP = {
  available: "border-green-300 bg-green-50 text-green-800",
  occupied: "border-red-300 bg-red-50 text-red-800",
  reserved: "border-amber-300 bg-amber-50 text-amber-800",
  cleaning: "border-sky-300 bg-sky-50 text-sky-800",
  maintenance: "border-slate-300 bg-slate-100 text-slate-500",
};

function errText(e) {
  const d = e?.response?.data;
  if (!d) return e?.message || "Something went wrong.";
  if (typeof d === "string") return d;
  if (d.detail) return d.detail;
  return Object.values(d).flat().join(" ");
}

export default function Wards() {
  const [wards, setWards] = useState([]);
  const [beds, setBeds] = useState([]);
  const [admissions, setAdmissions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null); // { type: "ward" | "bed" | "admit" | "bedinfo", bed? }
  const [form, setForm] = useState({});
  const [formErr, setFormErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));

  const load = useCallback(async () => {
    try {
      const [w, b, a, p, d] = await Promise.all(["wards", "beds", "admissions", "patients", "doctors"].map((r) => api.list(r)));
      setWards(w); setBeds(b); setAdmissions(a); setPatients(p); setDoctors(d); setError("");
    } catch (e) { setError(errText(e)); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const active = useMemo(() => admissions.filter((a) => a.active), [admissions]);
  const bedsByWard = useMemo(() => beds.reduce((m, b) => ((m[b.ward_id] ??= []).push(b), m), {}), [beds]);
  const freeBeds = useMemo(() => beds.filter((b) => b.status === "available"), [beds]);
  const bedByLabel = useMemo(() => Object.fromEntries(beds.map((b) => [b.label, b])), [beds]);
  const admittedCodes = useMemo(() => new Set(active.map((a) => a.patient_code)), [active]);
  const patientOptions = useMemo(
    () => patients.filter((p) => p.status === "active" && !admittedCodes.has(p.code)).map((p) => `${p.code} · ${p.name}`),
    [patients, admittedCodes]);
  const totals = useMemo(() => ({
    occupied: beds.filter((b) => b.status === "occupied").length,
    all: beds.filter((b) => b.status !== "maintenance").length,
  }), [beds]);

  function open(next, initial = {}) { setForm(initial); setFormErr(""); setModal(next); }
  function close() { if (!busy) setModal(null); }
  async function run(fn) {
    setBusy(true); setFormErr("");
    try { await fn(); await load(); setModal(null); }
    catch (e) { setFormErr(errText(e)); }
    setBusy(false);
  }

  const saveWard = () => run(() => api.create("wards", { name: form.name, code: form.code, ward_type: form.ward_type || "general", floor: form.floor || "", status: "active" }));
  const saveBed = () => run(() => api.create("beds", { ward: form.ward, number: form.number, bed_type: form.bed_type || "standard", daily_rate: Number(form.daily_rate || 0), status: "available" }));
  const admit = () => run(async () => {
    const bed = bedByLabel[form.bed];
    if (!form.patient || !bed) throw new Error("Choose a patient and a bed.");
    await api.create("admissions", {
      patient_code: form.patient.split(" · ")[0], bed: bed.id, doctor: form.doctor || "",
      reason: form.reason || "", expected_discharge: form.expected || null,
    });
  });
  const discharge = (id) => run(() => api.dischargeAdmission(id));
  const transfer = (id) => run(async () => {
    const bed = bedByLabel[form.to];
    if (!bed) throw new Error("Choose a bed to transfer to.");
    await api.transferAdmission(id, bed.id);
  });
  const setBedStatus = (b) => run(() => api.update("beds", b.id, { status: form.status || b.status }));

  const columns = [
    { key: "patient", label: "Patient", sortable: true, render: (r) => <IdCell name={r.patient} code={r.patient_code} /> },
    { key: "bed_label", label: "Ward / bed", render: (r) => `${r.ward} · ${r.bed_label}` },
    { key: "doctor", label: "Doctor" },
    { key: "reason", label: "Reason" },
    { key: "admitted_at", label: "Admitted", sortable: true, render: (r) => fmtDate(r.admitted_at.slice(0, 10)) },
    { key: "days", label: "Days" },
    { key: "charge", label: "Bed charge", render: (r) => money(r.charge) },
    { key: "actions", label: "Actions", render: (r) => (
      <ActionBtn onClick={() => open({ type: "bedinfo", bed: bedByLabel[r.bed_label] })}>Manage</ActionBtn>) },
  ];

  const bedModal = modal?.type === "bedinfo" ? beds.find((b) => b.id === modal.bed?.id) : null;
  const stay = bedModal ? active.find((a) => a.id === bedModal.admission_id) : null;

  return (
    <>
      <PageHeader title="Wards" subtitle={`${wards.length} ward(s) · ${totals.occupied} of ${totals.all} beds occupied`}
        actions={<div className="flex gap-2">
          <Button variant="secondary" onClick={() => open({ type: "ward" })}>+ Add ward</Button>
          <Button variant="secondary" onClick={() => open({ type: "bed" })}>+ Add bed</Button>
          <Button variant="primary" onClick={() => open({ type: "admit" })}>+ Admit patient</Button>
        </div>} />
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      {loading && <p className="text-sm text-slate-500">Loading wards…</p>}

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        {wards.map((w) => {
          const pct = w.total_beds ? Math.round((w.occupied_beds / w.total_beds) * 100) : 0;
          return (
            <section key={w.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-slate-900">{w.name} <span className="text-xs font-normal text-slate-500">({w.code})</span></h3>
                  <p className="text-xs capitalize text-slate-500">{w.ward_type} · {w.floor || "Location not set"}</p>
                </div>
                <Badge status={w.status} />
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
                <span>{w.occupied_beds}/{w.total_beds} occupied · {w.available_beds} free</span><span>{pct}%</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-blue-600" style={{ width: `${pct}%` }} /></div>
              <div className="mt-3 flex flex-wrap gap-2">
                {(bedsByWard[w.id] || []).map((b) => (
                  <button key={b.id} type="button" title={`${b.label} · ${b.bed_type} · ${b.status}${b.patient ? " · " + b.patient : ""}`}
                    onClick={() => open({ type: "bedinfo", bed: b }, { status: b.status })}
                    className={`rounded-md border px-2 py-1 text-xs font-medium ${CHIP[b.status] || CHIP.available}`}>{b.number}</button>
                ))}
                {!(bedsByWard[w.id] || []).length && <p className="text-xs text-slate-500">No beds yet. Use “+ Add bed”.</p>}
              </div>
            </section>
          );
        })}
      </div>
      <div className="mb-3 flex flex-wrap gap-3 text-xs text-slate-600">
        {Object.keys(CHIP).map((s) => <span key={s} className={`rounded-md border px-2 py-0.5 capitalize ${CHIP[s]}`}>{s}</span>)}
      </div>

      <h3 className="mb-2 mt-6 font-semibold text-slate-900">Current inpatients</h3>
      <DataTable columns={columns} rows={active} loading={loading} pageSize={8} empty="No patients are admitted right now." />

      {modal?.type === "ward" && (
        <Modal title="Add ward" onClose={close} footer={<><Button disabled={busy} onClick={close}>Cancel</Button><Button variant="primary" disabled={busy || !form.name || !form.code} onClick={saveWard}>Save ward</Button></>}>
          <div className="grid gap-3">
            <Field label="Ward name"><input className={inputCls} value={form.name || ""} onChange={set("name")} /></Field>
            <Field label="Code"><input className={inputCls} maxLength={10} value={form.code || ""} onChange={set("code")} /></Field>
            <Field label="Type"><Select value={form.ward_type || ""} onChange={set("ward_type")} placeholder="Choose type" options={WARD_TYPES} /></Field>
            <Field label="Floor / building"><input className={inputCls} value={form.floor || ""} onChange={set("floor")} /></Field>
            {formErr && <p role="alert" className="text-sm text-red-600">{formErr}</p>}
          </div>
        </Modal>)}

      {modal?.type === "bed" && (
        <Modal title="Add bed" onClose={close} footer={<><Button disabled={busy} onClick={close}>Cancel</Button><Button variant="primary" disabled={busy || !form.ward || !form.number} onClick={saveBed}>Save bed</Button></>}>
          <div className="grid gap-3">
            <Field label="Ward"><Select value={form.ward || ""} onChange={set("ward")} placeholder="Choose ward" options={wards.map((w) => w.name)} /></Field>
            <Field label="Room / bed number"><input className={inputCls} value={form.number || ""} onChange={set("number")} /></Field>
            <Field label="Bed type"><Select value={form.bed_type || ""} onChange={set("bed_type")} placeholder="Standard" options={BED_TYPES} /></Field>
            <Field label="Daily rate (KES)"><input className={inputCls} inputMode="numeric" value={form.daily_rate || ""} onChange={set("daily_rate")} /></Field>
            {formErr && <p role="alert" className="text-sm text-red-600">{formErr}</p>}
          </div>
        </Modal>)}

      {modal?.type === "admit" && (
        <Modal title="Admit patient" onClose={close} footer={<><Button disabled={busy} onClick={close}>Cancel</Button><Button variant="primary" disabled={busy} onClick={admit}>Admit</Button></>}>
          <div className="grid gap-3">
            <Field label="Patient"><Select value={form.patient || ""} onChange={set("patient")} placeholder="Choose patient" options={patientOptions} /></Field>
            <Field label="Bed (available only)"><Select value={form.bed || ""} onChange={set("bed")} placeholder="Choose bed" options={freeBeds.map((b) => b.label)} /></Field>
            <Field label="Attending doctor"><Select value={form.doctor || ""} onChange={set("doctor")} placeholder="Optional" options={doctors.map((d) => d.name)} /></Field>
            <Field label="Reason for admission"><input className={inputCls} value={form.reason || ""} onChange={set("reason")} /></Field>
            <Field label="Expected discharge"><input type="date" className={inputCls} value={form.expected || ""} onChange={set("expected")} /></Field>
            {formErr && <p role="alert" className="text-sm text-red-600">{formErr}</p>}
          </div>
        </Modal>)}

      {bedModal && (
        <Modal title={`Bed ${bedModal.label}`} onClose={close} footer={<Button disabled={busy} onClick={close}>Close</Button>}>
          <dl className="mb-4 grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs text-slate-500">Ward</dt><dd className="font-semibold">{bedModal.ward}</dd></div>
            <div><dt className="text-xs text-slate-500">Type · daily rate</dt><dd className="font-semibold capitalize">{bedModal.bed_type} · {money(bedModal.daily_rate)}</dd></div>
            <div><dt className="text-xs text-slate-500">Status</dt><dd><Badge status={bedModal.status} /></dd></div>
            <div><dt className="text-xs text-slate-500">Patient</dt><dd className="font-semibold">{bedModal.patient || "None"}</dd></div>
          </dl>
          {stay ? (
            <div className="grid gap-3">
              <p className="text-sm text-slate-600">Admitted {fmtDate(stay.admitted_at.slice(0, 10))} · {stay.days} day(s) · bed charge so far {money(stay.charge)}</p>
              <Field label="Transfer to bed"><Select value={form.to || ""} onChange={set("to")} placeholder="Choose an available bed" options={freeBeds.map((b) => b.label)} /></Field>
              <div className="flex gap-2">
                <Button variant="secondary" disabled={busy || !form.to} onClick={() => transfer(stay.id)}>Transfer</Button>
                <Button variant="primary" disabled={busy} onClick={() => discharge(stay.id)}>Discharge patient</Button>
              </div>
            </div>
          ) : (
            <div className="grid gap-3">
              <Field label="Set bed status"><Select value={form.status || bedModal.status} onChange={set("status")} options={BED_STATUSES} /></Field>
              <div className="flex gap-2">
                <Button variant="secondary" disabled={busy} onClick={() => setBedStatus(bedModal)}>Save status</Button>
                {bedModal.status === "available" && <Button variant="primary" onClick={() => open({ type: "admit" }, { bed: bedModal.label })}>Admit patient here</Button>}
              </div>
            </div>
          )}
          {formErr && <p role="alert" className="mt-3 text-sm text-red-600">{formErr}</p>}
        </Modal>)}
    </>
  );
}