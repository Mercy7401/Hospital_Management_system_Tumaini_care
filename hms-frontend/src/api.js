// One place for every backend call.
// - VITE_API_URL empty  -> runs on demo data in src/data/mock.js (nothing to install on the server)
// - VITE_API_URL set    -> talks to Django REST + JWT
import axios from "axios";
import { db, mockReceipt } from "./data/mock";

const BASE = import.meta.env.VITE_API_URL;
export const USE_MOCK = !BASE;

const http = axios.create({ baseURL: BASE });
http.interceptors.request.use((cfg) => {
  const token = localStorage.getItem("access");
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

const PATHS = {
  departments: "departments",
  doctors: "doctors",
  patients: "patients",
  appointments: "appointments",
  records: "medical-records",
  prescriptions: "prescriptions",
  medicines: "medicines",
  invoices: "billing/invoices",
  payments: "billing/payments",
  wards: "wards",
  beds: "beds",
  admissions: "admissions",
  wardStaff: "ward-staff",
};

const CODE_PREFIX = { patients: "PAT", appointments: "APT", records: "REC", prescriptions: "RX", invoices: "INV", admissions: "ADM" };

const store = {};
const table = (res) => (store[res] ??= structuredClone(db[res]));
const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));

// ---------- auth ----------
export async function login(email, password) {
  if (USE_MOCK) {
    await wait(400);
    if (!email || !password) throw new Error("Enter your email and password.");
    return { name: "System Admin", role: "Admin", email };
  }
  let data;
  try {
    ({ data } = await http.post("/auth/login/", { email, password }));
  } catch (e) {
    if (!e.response) throw new Error("Cannot reach the server. Check that Django is running and that CORS allows this address.");
    if (e.response.status === 429) throw new Error("Too many attempts. Wait a minute and try again.");
    if (e.response.status === 401) throw new Error("Wrong email or password.");
    throw new Error(`Login failed (status ${e.response.status}).`);
  }
  localStorage.setItem("access", data.access);
  try {
    return (await http.get("/auth/me/")).data;
  } catch (e) {
    throw new Error(`Signed in, but loading your profile failed (status ${e.response?.status ?? "no response"}).`);
  }
}
export async function changePassword(current_password, new_password) {
  if (USE_MOCK) { await wait(400); return; }
  try {
    await http.post("/auth/change-password/", { current_password, new_password });
  } catch (e) {
    throw new Error(e.response?.data?.detail || "Could not change the password. Check your current password.");
  }
}

// ---------- generic CRUD ----------
export async function list(res) {
  if (USE_MOCK) { await wait(150); return table(res); }
  const { data } = await http.get(`/${PATHS[res]}/`, { params: { page_size: 1000 } });
  return data.results ?? data;
}

export async function create(res, body) {
  if (USE_MOCK) {
    await wait(150);
    const t = table(res);
    const item = { ...body, id: Math.max(0, ...t.map((x) => x.id)) + 1 };
    if (CODE_PREFIX[res]) item.code = `${CODE_PREFIX[res]}-${new Date().getFullYear()}-${String(item.id).padStart(5, "0")}`;
    t.unshift(item);
    return item;
  }
  return (await http.post(`/${PATHS[res]}/`, body)).data;
}

export async function update(res, id, body) {
  if (USE_MOCK) {
    await wait(100);
    const t = table(res);
    const i = t.findIndex((x) => x.id === id);
    t[i] = { ...t[i], ...body };
    return t[i];
  }
  return (await http.patch(`/${PATHS[res]}/${id}/`, body)).data;
}

// ---------- M-Pesa (Daraja STK Push) ----------
const pendingMock = {};

export async function payInvoice(invoice, phone, amount) {
  if (USE_MOCK) {
    await wait(700);
    const id = Date.now();
    pendingMock[id] = { polls: 0, invoice, phone, amount: Number(amount) };
    return { payment_id: id, message: "Check your phone and enter your M-Pesa PIN." };
  }
  try {
    const { data } = await http.post(`/${PATHS.invoices}/${invoice.id}/pay/`, { phone, amount });
    return data; // { payment_id, message }
  } catch (e) {
    throw new Error(e.response?.data?.error || "Could not send the M-Pesa request.");
  }
}

export async function paymentStatus(paymentId) {
  if (USE_MOCK) {
    await wait(200);
    const p = pendingMock[paymentId];
    p.polls += 1;
    if (p.polls < 3) return { status: "pending" };
    // Demo: a number ending in 000 simulates the customer cancelling the prompt.
    if (p.phone.replace(/\D/g, "").endsWith("000")) return { status: "failed", message: "Request cancelled by the customer." };
    const rc = mockReceipt();
    const inv = table("invoices").find((x) => x.id === p.invoice.id);
    inv.paid += p.amount;
    inv.status = inv.paid >= inv.amount ? "paid" : "partial";
    table("payments").unshift({
      id: Date.now(), date: new Date().toISOString().slice(0, 10), invoice_code: inv.code,
      patient: inv.patient, phone: p.phone, amount: p.amount, receipt: rc, status: "success",
    });
    return { status: "success", receipt: rc };
  }
  const { data } = await http.get(`/${PATHS.payments}/${paymentId}/status/`);
  return data; // { status: pending|success|failed, receipt, message }
}
export async function dischargeAdmission(id) {
  if (USE_MOCK) throw new Error("Admissions need the Django backend (demo mode is on).");
  return (await http.post(`/${PATHS.admissions}/${id}/discharge/`)).data;
}

export async function transferAdmission(id, bed) {
  if (USE_MOCK) throw new Error("Admissions need the Django backend (demo mode is on).");
  return (await http.post(`/${PATHS.admissions}/${id}/transfer/`, { bed })).data;
}