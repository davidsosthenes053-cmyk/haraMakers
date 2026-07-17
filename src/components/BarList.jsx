// A lightweight horizontal bar chart: pass [{ name, value }] rows.
export default function BarList({ data, unit = "kg", empty = "No data yet." }) {
  if (!data || data.length === 0) {
    return <p className="text-ink-faint text-sm py-6">{empty}</p>;
  }
  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="space-y-3">
      {data.map((d) => (
        <div key={d.name}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-ink">{d.name}</span>
            <span className="text-ink-soft">
              {d.value.toLocaleString()} {unit}
            </span>
          </div>
          <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
            <div
              className="h-full bg-brand rounded-full"
              style={{ width: `${(d.value / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}