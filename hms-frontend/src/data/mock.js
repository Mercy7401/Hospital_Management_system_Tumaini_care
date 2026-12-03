// Demo data so the UI runs without a backend. Shapes match the Django serializers in README.md.
import { addDays, toISO } from "../lib/fmt";

let s = 11;
const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (arr) => arr[int(0, arr.length - 1)];
const pad = (n, l = 5) => String(n).padStart(l, "0");
const TODAY = new Date();
const YEAR = TODAY.getFullYear();
const code = (prefix, n) => `${prefix}-${YEAR}-${pad(n)}`;

const FIRST = ["Wanjiku", "Otieno", "Achieng", "Kamau", "Mwangi", "Njeri", "Kipchoge", "Atieno", "Omondi", "Wambui",
  "Mutua", "Akinyi", "Barasa", "Chebet", "Kiprop", "Naliaka", "Hassan", "Fatuma", "Mohamed", "Zawadi", "Baraka",
  "Neema", "Juma", "Amani", "Faith", "Brian", "Grace", "Peter", "Mercy", "Dennis"];
const LAST = ["Kamau", "Otieno", "Mwangi", "Wekesa", "Njoroge", "Kiplagat", "Ochieng", "Mutiso", "Karanja", "Wafula",
  "Odhiambo", "Kimani", "Chepkoech", "Abdi", "Nyaga", "Onyango", "Maina", "Ndung'u", "Rotich", "Mohamed"];
const fullName = () => `${pick(FIRST)} ${pick(LAST)}`;

// ---------- departments & doctors ----------
const DEPTS = [
  ["Cardiology", "CARD", "Heart and vascular care"],
  ["Dermatology", "DERM", "Skin, hair and nail conditions"],
  ["ENT", "ENT", "Ear, nose and throat"],
  ["Gastroenterology", "GAST", "Digestive system and liver"],
  ["General Medicine", "GENM", "Primary care and general consultations"],
  ["Maternity", "MATE", "Antenatal, delivery and postnatal care"],
  ["Neurology", "NEUR", "Brain, spine and nervous system"],
  ["Ophthalmology", "OPHT", "Eye and vision care"],
  ["Orthopedics", "ORTH", "Bones, joints and musculoskeletal care"],
  ["Pediatrics", "PEDI", "Medical care for infants and children"],
  ["Radiology", "RADI", "X-ray, ultrasound and imaging"],
  ["Mortuary", "MORT", "Mortuary and pathology services"],
];
const usedNames = new Set();
const docName = () => { let n; do { n = `Dr. ${fullName()}`; } while (usedNames.has(n)); usedNames.add(n); return n; };

const doctors = [];
const departments = DEPTS.map(([name, c, description], i) => {
  const id = i + 1;
  const docs = [0, 1].map(() => {
    const d = { id: doctors.length + 1, name: docName(), department: name, department_id: id, status: "active" };
    d.email = `${d.name.toLowerCase().replace(/[^a-z]/g, ".").replace(/\.+/g, ".")}@citycare.co.ke`;
    d.phone = `07${int(10, 99)}${int(100000, 999999)}`;
    doctors.push(d);
    return d;
  });
  return { id, name, code: c, description, head_doctor: docs[0].name, status: "active" };
});
const bookableDepts = departments.filter((d) => d.code !== "MORT");

// ---------- patients ----------
const BLOOD = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-", ""];
const patients = Array.from({ length: 120 }, (_, i) => {
  const name = fullName();
  return {
    id: i + 1,
    code: code("PAT", i + 1),
    name,
    gender: pick(["Male", "Female"]),
    dob: `${int(1950, 2018)}-${pad(int(1, 12), 2)}-${pad(int(1, 28), 2)}`,
    phone: `07${int(10, 99)}${int(100000, 999999)}`,
    email: `${name.toLowerCase().replace(/[^a-z]/g, ".")}@example.com`,
    blood_group: pick(BLOOD),
    status: rnd() < 0.1 ? "inactive" : "active",
    created_at: toISO(addDays(TODAY, -int(0, 400))),
  };
});
const activePatients = patients.filter((p) => p.status === "active");

// ---------- appointments ----------
const REASONS = ["Routine check-up", "Persistent headache", "Fever and cough", "Post-operative review",
  "Blood pressure review", "Thyroid function review", "Antenatal visit", "Back pain", "Skin rash", "Follow-up visit"];
const TIMES = ["08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "12:30", "13:30", "14:00", "15:00", "16:00", "16:30"];

let appointments = Array.from({ length: 300 }, (_, i) => {
  const offset = int(-70, 50);
  const d = addDays(TODAY, offset);
  const dept = pick(bookableDepts);
  const doc = pick(doctors.filter((x) => x.department_id === dept.id));
  const pat = pick(activePatients);
  const status = offset < 0
    ? pick(["completed", "completed", "completed", "completed", "completed", "completed", "cancelled", "no_show"])
    : pick(["scheduled", "scheduled", "confirmed"]);
  return {
    id: i + 1,
    code: code("APT", i + 1),
    date: toISO(d),
    time: pick(TIMES),
    patient: pat.name,
    patient_code: pat.code,
    doctor: doc.name,
    department: dept.name,
    reason: pick(REASONS),
    status,
    booked_at: addDays(d, -int(1, 20)).toISOString(),
  };
});
appointments.sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1));

// ---------- medical records ----------
const SCENARIOS = [
  ["Fever, headache and joint pains for three days", "Uncomplicated malaria", "Artemether-lumefantrine for 3 days; rest and fluids"],
  ["Fever, dry cough and sore throat for four days", "Acute viral upper respiratory tract infection", "Rest, oral fluids and antipyretic; review if fever persists beyond 72 hours"],
  ["Burning chest pain after meals", "Gastro-oesophageal reflux", "Omeprazole 20 mg daily; avoid late heavy meals"],
  ["Persistent headache and blurred vision", "Tension headache", "Analgesia and hydration; review in two weeks"],
  ["Frequent urination and excessive thirst", "Type 2 diabetes mellitus", "Metformin 500 mg twice daily; dietary counselling"],
  ["Elevated blood pressure readings at home", "Hypertension", "Amlodipine 5 mg daily; reduce salt intake; review in 4 weeks"],
  ["Cough and wheeze at night", "Asthma", "Salbutamol inhaler as needed; avoid known triggers"],
  ["Lower abdominal pain and painful urination", "Urinary tract infection", "Ciprofloxacin 500 mg twice daily for 5 days"],
];
const NOTES = ["Vitals stable throughout the consultation.", "Patient advised on warning signs and when to return.", "Counselled on medication adherence."];

const patientByCode = Object.fromEntries(patients.map((p) => [p.code, p]));
const docByName = Object.fromEntries(doctors.map((d) => [d.name, d]));

const records = appointments
  .filter((a) => a.status === "completed")
  .map((a, i) => {
    const [symptoms, diagnosis, treatment] = pick(SCENARIOS);
    const p = patientByCode[a.patient_code];
    const doc = docByName[a.doctor];
    return {
      id: i + 1,
      code: code("REC", i + 1),
      date: a.date,
      patient: a.patient,
      patient_code: a.patient_code,
      dob: p.dob,
      gender: p.gender,
      doctor: a.doctor,
      specialization: doc.department,
      appointment: a.code,
      symptoms,
      vitals: {
        temperature: (36.1 + rnd() * 2.8).toFixed(1),
        blood_pressure: `${int(100, 150)}/${int(60, 95)}`,
        heart_rate: int(60, 105),
        respiratory_rate: int(12, 22),
        oxygen_saturation: int(94, 100),
        weight: (int(45, 95) + rnd()).toFixed(1),
        height: (int(150, 190) + rnd()).toFixed(1),
      },
      diagnosis,
      treatment,
      notes: pick(NOTES),
      follow_up: rnd() < 0.4 ? toISO(addDays(new Date(a.date), 14)) : "",
      recorded_at: addDays(new Date(a.date), 1).toISOString(),
      status: i % 20 === 0 ? "archived" : "active",
    };
  });

// ---------- medicines & prescriptions ----------
const medicines = [
  ["Amoxicillin", "500 mg", "Antibiotics"], ["Ciprofloxacin", "500 mg", "Antibiotics"],
  ["Paracetamol", "500 mg", "Analgesics"], ["Ibuprofen", "400 mg", "Analgesics"], ["Diclofenac", "50 mg", "Analgesics"],
  ["Metformin", "500 mg", "Antidiabetics"], ["Amlodipine", "5 mg", "Antihypertensives"], ["Losartan", "50 mg", "Antihypertensives"],
  ["Omeprazole", "20 mg", "Gastrointestinal"], ["Cetirizine", "10 mg", "Antihistamines"], ["Coartem", "80/480 mg", "Antimalarials"],
  ["Salbutamol inhaler", "2 puffs", "Respiratory"], ["Atorvastatin", "20 mg", "Cardiovascular"], ["Vitamin D3", "1000 IU", "Supplements"],
  ["Folic acid", "5 mg", "Supplements"], ["Ferrous sulphate", "200 mg", "Supplements"], ["ORS sachet", "1 sachet", "Rehydration"],
  ["Prednisolone", "5 mg", "Corticosteroids"],
].map(([name, strength, category], i) => ({ id: i + 1, name, strength, category }));

const FREQ = ["Once daily", "Twice daily", "3 times/day", "Once daily at night"];
const prescriptions = records.slice(0, 80).map((r, i) => ({
  id: i + 1,
  code: code("RX", i + 1),
  date: r.date,
  patient: r.patient,
  patient_code: r.patient_code,
  doctor: r.doctor,
  diagnosis: r.diagnosis,
  items: Array.from({ length: int(1, 3) }, () => {
    const m = pick(medicines);
    return { name: m.name, dose: m.strength, frequency: pick(FREQ), days: pick([3, 5, 7, 10, 14, 30]) };
  }),
  status: pick(["issued", "issued", "issued", "issued", "dispensed", "cancelled"]),
}));

// ---------- billing ----------
const SERVICES = [["Consultation", 1500], ["Laboratory tests", 2800], ["Pharmacy", 1900], ["X-ray", 3500],
  ["Ultrasound scan", 4000], ["Admission (per day)", 8500], ["Minor procedure", 6000]];
const receipt = () => "T" + Array.from({ length: 9 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789"[int(0, 33)]).join("");

const invoices = records.slice(0, 60).map((r, i) => {
  const [description, amount] = pick(SERVICES);
  const r1 = rnd();
  const paid = r1 < 0.55 ? amount : r1 < 0.75 ? Math.round((amount * 0.5) / 100) * 100 : 0;
  return {
    id: i + 1,
    code: code("INV", i + 1),
    date: r.date,
    patient: r.patient,
    patient_code: r.patient_code,
    patient_phone: patientByCode[r.patient_code].phone,
    description,
    amount,
    paid,
    status: paid >= amount ? "paid" : paid > 0 ? "partial" : "unpaid",
  };
});

const payments = invoices
  .filter((v) => v.paid > 0)
  .map((v, i) => ({
    id: i + 1,
    date: v.date,
    invoice_code: v.code,
    patient: v.patient,
    phone: v.patient_phone,
    amount: v.paid,
    receipt: receipt(),
    status: "success",
  }));

export const db = { departments, doctors, patients, appointments, records, prescriptions, medicines, invoices, payments };
export const mockReceipt = receipt;
