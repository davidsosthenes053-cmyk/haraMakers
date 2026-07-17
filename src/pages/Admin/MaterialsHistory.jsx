import { useState, useEffect } from "react";
import { supabase } from "../../supabaseClient";
import Card from "../../components/Card";
import BarList from "../../components/BarList";
import {
  totalGrossWeight,
  totalSortedWeight,
  weightBySource,
  weightByType,
  weightOverTime,
  filterByRange,
} from "./wasteAnalytics";

const RANGES = [
  { key: "all", label: "All time" },
  { key: "1y", label: "1 year" },
  { key: "90d", label: "90 days" },
  { key: "30d", label: "30 days" },
  { key: "7d", label: "7 days" },
];

export default function MaterialsHistory() {
  const [batches, setBatches] = useState([]);
  const [sourceMap, setSourceMap] = useState({});
  const [typeMap, setTypeMap] = useState({});
  const [userMap, setUserMap] = useState({});
  const [range, setRange] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    const [b, s, w, u] = await Promise.all([
      supabase.from("batches").select("*").order("intake_date", { ascending: false }),
      supabase.from("sources").select("id, name"),
      supabase.from("waste_types").select("id, name"),
      supabase.from("app_users").select("id, full_name"),
    ]);
    if (b.data) setBatches(b.data);
    if (s.data) setSourceMap(Object.fromEntries(s.data.map((x) => [x.id, x.name])));
    if (w.data) setTypeMap(Object.fromEntries(w.data.map((x) => [x.id, x.name])));
    if (u.data) setUserMap(Object.fromEntries(u.data.map((x) => [x.id, x.full_name])));
    setLoading(false);
  }

  const filtered = filterByRange(batches, range);

  const bySource = weightBySource(filtered, sourceMap).map((r) => ({ name: r.name, value: r.weight }));
  const byType = weightByType(filtered, typeMap).map((r) => ({ name: r.name, value: r.weight }));
  const overTime = weightOverTime(filtered).map((r) => ({ name: r.month, value: r.weight }));

  if (loading) return <p className="text-ink-faint py-8">Loading…</p>;

  return (
    <div>
      {/* Range filter */}
      <div className="flex gap-1 mb-6">
        {RANGES.map((r) => (
          <button
            key={r.key}
            onClick={() => setRange(r.key)}
            className={`px-3 py-1.5 text-sm rounded-lg transition ${
              range === r.key ? "bg-brand-light text-brand font-medium" : "text-ink-soft hover:bg-gray-50"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* Summary numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Card>
          <p className="text-sm text-ink-soft">Batches</p>
          <p className="text-2xl font-semibold text-ink">{filtered.length}</p>
        </Card>
        <Card>
          <p className="text-sm text-ink-soft">Gross received</p>
          <p className="text-2xl font-semibold text-ink">{totalGrossWeight(filtered).toLocaleString()} kg</p>
        </Card>
        <Card>
          <p className="text-sm text-ink-soft">Sorted (usable)</p>
          <p className="text-2xl font-semibold text-ink">{totalSortedWeight(filtered).toLocaleString()} kg</p>
        </Card>
      </div>

      {/* Trends */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <Card>
          <h3 className="text-sm font-semibold text-ink mb-4">Waste received by source</h3>
          <BarList data={bySource} empty="No batches in this range." />
        </Card>
        <Card>
          <h3 className="text-sm font-semibold text-ink mb-4">Waste received by type</h3>
          <BarList data={byType} empty="No batches in this range." />
        </Card>
      </div>

      <Card className="mb-6">
        <h3 className="text-sm font-semibold text-ink mb-4">Waste received over time (monthly)</h3>
        <BarList data={overTime} empty="No batches in this range." />
      </Card>

      {/* Full activity list */}
      <Card>
        <h3 className="text-sm font-semibold text-ink mb-4">Activity log</h3>
        {filtered.length === 0 ? (
          <p className="text-ink-faint text-sm">No records in this range.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-ink-soft text-left">
              <tr>
                <th className="py-2 font-medium">Date</th>
                <th className="py-2 font-medium">Code</th>
                <th className="py-2 font-medium">Source</th>
                <th className="py-2 font-medium">Type</th>
                <th className="py-2 font-medium">Gross</th>
                <th className="py-2 font-medium">Sorted</th>
                <th className="py-2 font-medium">Logged by</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id} className="border-t border-gray-100">
                  <td className="py-2 text-ink-soft">{new Date(b.intake_date).toLocaleDateString()}</td>
                  <td className="py-2 text-ink font-medium">{b.batch_code}</td>
                  <td className="py-2 text-ink-soft">{sourceMap[b.source_id] || "—"}</td>
                  <td className="py-2 text-ink-soft">{typeMap[b.waste_type_id] || "—"}</td>
                  <td className="py-2 text-ink-soft">{b.gross_weight_kg} kg</td>
                  <td className="py-2 text-ink-soft">{b.sorted_weight_kg ?? "—"}</td>
                  <td className="py-2 text-ink-soft">{userMap[b.created_by] || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}