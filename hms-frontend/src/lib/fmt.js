export const toISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const todayISO = () => toISO(new Date());
const parse = (iso) => new Date(String(iso).slice(0, 10) + "T00:00:00");

export const fmtDate = (iso) =>
  iso ? parse(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
export const fmtDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—";
export const money = (n) => `KES ${Number(n || 0).toLocaleString("en-KE")}`;
export const initials = (name = "") =>
  name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

export const bmi = (kg, cm) => {
  if (!kg || !cm) return null;
  const v = kg / (cm / 100) ** 2;
  const label = v < 18.5 ? "Underweight" : v < 25 ? "Normal" : v < 30 ? "Overweight" : "Obese";
  return { value: v.toFixed(1), label };
};

// 0712 345 678 / +254712345678 / 712345678  ->  254712345678
export const toMsisdn = (phone) => {
  let p = String(phone || "").replace(/\D/g, "");
  if (p.startsWith("0")) p = "254" + p.slice(1);
  else if (/^[71]/.test(p)) p = "254" + p;
  return p;
};
export const validMsisdn = (phone) => /^254[17]\d{8}$/.test(toMsisdn(phone));
