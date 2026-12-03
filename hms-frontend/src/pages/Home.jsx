import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import { Card, PageHeader } from "../components/ui";

const LINKS = [
  ["Patients", "/admin/patients", "Register patients and search their details."],
  ["Appointments", "/admin/appointments", "Book visits and track their status."],
  ["Medical Records", "/admin/medical-records", "Review vitals, diagnoses and treatment."],
  ["Prescriptions", "/admin/prescriptions", "Issue and look up prescriptions."],
  ["Billing", "/admin/billing", "Create invoices and collect payment with M-Pesa."],
  ["Admin Dashboard", "/admin/dashboard", "Hospital-wide numbers and charts."],
];

export default function Home() {
  const { user } = useAuth();
  return (
    <>
      <PageHeader title={`Welcome, ${user?.name}`} subtitle="Pick up where you left off." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {LINKS.map(([t, to, d]) => (
          <Link key={to} to={to} className="group focus-visible:outline-2 focus-visible:outline-blue-600">
            <Card className="h-full transition-colors group-hover:border-blue-300">
              <div className="text-sm font-semibold text-slate-900">{t}</div>
              <p className="mt-1 text-sm text-slate-500">{d}</p>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
