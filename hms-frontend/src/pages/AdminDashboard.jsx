import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAuth } from "../auth";
import { useResource } from "../lib/useResource";
import { fmtDate, money, todayISO } from "../lib/fmt";
import { ActionBtn, Badge, Button, Card, Empty, PageHeader, StatCard, statusLabel } from "../components/ui";

const STATUS_COLORS = { cancelled: "#dc2626", completed: "#f59e0b", confirmed: "#16a34a", no_show: "#7c3aed", scheduled: "#2563eb" };

function Row({ main, sub, code, status, onView }) {
  return (
    <li className="flex items-center justify-between gap-3 border-b border-slate-100 py-2.5 last:border-0">
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold text-slate-900">{main}</div>
        <div className="truncate text-xs text-slate-500">{sub}</div>
        <div className="font-mono text-[10px] text-slate-400">{code}</div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Badge status={status} />
        <ActionBtn onClick={onView}>View</ActionBtn>
      </div>
    </li>
  );
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const pats = useResource("patients");
  const docs = useResource("doctors");
  const deps = useResource("departments");
  const appts = useResource("appointments");
  const recs = useResource("records");
  const rx = useResource("prescriptions");
  const meds = useResource("medicines");
  const inv = useResource("invoices");
  const pays = useResource("payments");

  const all = [pats, docs, deps, appts, recs, rx, meds, inv, pays];
  const refresh = () => all.forEach((r) => r.reload());

  const d = useMemo(() => {
    const today = todayISO();
    const month = today.slice(0, 7);
    const activeStatuses = ["scheduled", "confirmed"];
    const statusCounts = Object.keys(STATUS_COLORS)
      .map((k) => ({ key: k, name: statusLabel(k), value: appts.items.filter((a) => a.status === k).length }))
      .filter((x) => x.value > 0);
    const perDept = deps.items.map((dep) => ({ name: dep.name, value: docs.items.filter((x) => x.department === dep.name).length }));
    const cats = {};
    meds.items.forEach((m) => { cats[m.category] = (cats[m.category] || 0) + 1; });
    return {
      today,
      newPatients: pats.items.filter((p) => (p.created_at || "").startsWith(month)).length,
      todays: appts.items.filter((a) => a.date === today),
      upcoming: appts.items.filter((a) => a.date >= today && activeStatuses.includes(a.status)).sort((a, b) => (a.date + a.time > b.date + b.time ? 1 : -1)),
      recentRx: [...rx.items].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 4),
      recentInv: [...inv.items].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 4),
      statusCounts, perDept,
      medCats: Object.entries(cats).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
      revenue: pays.items.filter((p) => p.status === "success" && (p.date || "").startsWith(month)).reduce((s, p) => s + Number(p.amount), 0),
    };
  }, [pats.items, docs.items, deps.items, appts.items, rx.items, meds.items, inv.items, pays.items]);

  return (
    <>
      <PageHeader title="Administrator dashboard" subtitle={`Welcome back, ${user?.name}.`} actions={<Button onClick={refresh}>Refresh</Button>} />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Patients" value={pats.items.length} sub={`${pats.items.filter((p) => p.status === "active").length} active`} />
        <StatCard label="New patients this month" value={d.newPatients} />
        <StatCard label="Doctors" value={docs.items.length} sub={`${docs.items.filter((x) => x.status === "active").length} active`} />
        <StatCard label="Departments" value={deps.items.length} />
        <StatCard label="Today's appointments" value={d.todays.length} />
        <StatCard label="Upcoming appointments" value={d.upcoming.length} />
        <StatCard label="Medical records" value={recs.items.length} sub={`${recs.items.filter((r) => r.status === "archived").length} archived`} />
        <StatCard label="Prescriptions" value={rx.items.length} sub={`${rx.items.filter((r) => r.status === "issued").length} issued`} />
        <StatCard label="Medicines" value={meds.items.length} sub={`${d.medCats.length} categories`} />
        <StatCard label="Collected this month" value={money(d.revenue)} sub="M-Pesa and other payments" />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Card title="Appointments by status" bodyClass="p-4 pt-2">
          <div role="img" aria-label="Semicircle chart of appointments by status">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={d.statusCounts} dataKey="value" nameKey="name" startAngle={180} endAngle={0} cx="50%" cy="85%" innerRadius={70} outerRadius={115} paddingAngle={1} stroke="none">
                  {d.statusCounts.map((s) => <Cell key={s.key} fill={STATUS_COLORS[s.key]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
            {d.statusCounts.map((s) => (
              <li key={s.key} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: STATUS_COLORS[s.key] }} />{s.name} ({s.value})</li>
            ))}
          </ul>
        </Card>

        <Card title="Doctors by department" bodyClass="p-4 pt-2">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={d.perDept} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="name" interval={0} angle={-35} textAnchor="end" height={78} tick={{ fontSize: 10, fill: "#64748b" }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#64748b" }} />
              <Tooltip cursor={{ fill: "#f1f5f9" }} />
              <Bar dataKey="value" name="Doctors" fill="#2563eb" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Medicines by category" bodyClass="p-4 pt-2">
          <ResponsiveContainer width="100%" height={Math.max(180, d.medCats.length * 28)}>
            <BarChart data={d.medCats} layout="vertical" margin={{ top: 6, right: 12, left: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: "#64748b" }} />
              <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: "#475569" }} />
              <Tooltip cursor={{ fill: "#f1f5f9" }} />
              <Bar dataKey="value" name="Medicines" fill="#2563eb" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Upcoming appointments">
          {d.upcoming.length === 0 ? <Empty title="No upcoming appointments" /> : (
            <ul>{d.upcoming.slice(0, 5).map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 border-b border-slate-100 py-2.5 last:border-0">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900">{fmtDate(a.date)} · {a.time}</div>
                  <div className="truncate text-xs text-slate-500">{a.patient} - {a.doctor}</div>
                  <div className="font-mono text-[10px] text-slate-400">{a.code}</div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge status={a.status} />
                  <ActionBtn onClick={() => nav(`/admin/appointments/${a.id}`)}>View</ActionBtn>
                </div>
              </li>
            ))}</ul>
          )}
        </Card>

        <Card title="Today's appointments">
          {d.todays.length === 0 ? <Empty title="Nothing scheduled for today" /> : (
            <ul>{d.todays.slice(0, 5).map((a) => (
              <Row key={a.id} main={`${a.time} · ${a.patient}`} sub={a.doctor} code={a.code} status={a.status} onView={() => nav(`/admin/appointments/${a.id}`)} />
            ))}</ul>
          )}
        </Card>

        <Card title="Recent prescriptions">
          <ul>{d.recentRx.map((r) => (
            <Row key={r.id} main={`${fmtDate(r.date)} · ${r.patient}`} sub={r.items.map((i) => i.name).join(", ")} code={r.code} status={r.status}
              onView={() => nav("/admin/prescriptions", { state: { open: r.id } })} />
          ))}</ul>
        </Card>

        <Card title="Recent invoices">
          <ul>{d.recentInv.map((v) => (
            <Row key={v.id} main={`${fmtDate(v.date)} · ${v.patient}`} sub={`${v.description} - ${money(v.amount)}`} code={v.code} status={v.status}
              onView={() => nav("/admin/billing")} />
          ))}</ul>
        </Card>
      </div>
    </>
  );
}
