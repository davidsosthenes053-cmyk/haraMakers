
function deliveriesFrom(batches) {
  const seen = new Set();
  const out = [];
  batches.forEach((b) => {
    if (b.delivery_code) {
      if (!seen.has(b.delivery_code)) {
        seen.add(b.delivery_code);
        out.push(b);
      }
    } else {
      out.push(b);
    }
  });
  return out;
}

export function totalGrossWeight(batches) {
  return deliveriesFrom(batches).reduce((sum, b) => sum + Number(b.gross_weight_kg || 0), 0);
}

export function totalSortedWeight(batches) {
  return batches.reduce((sum, b) => sum + Number(b.sorted_weight_kg || 0), 0);
}

export function weightBySource(batches, sourceMap) {
  const acc = {};
  deliveriesFrom(batches).forEach((b) => {
    const name = sourceMap[b.source_id] || "Unknown";
    acc[name] = (acc[name] || 0) + Number(b.gross_weight_kg || 0);
  });
  return Object.entries(acc)
    .map(([name, weight]) => ({ name, weight }))
    .sort((a, b) => b.weight - a.weight);
}

export function weightByType(batches, typeMap) {
  const acc = {};
  batches.forEach((b) => {
    const name = typeMap[b.waste_type_id] || "Unknown";
    acc[name] = (acc[name] || 0) + Number(b.sorted_weight_kg || 0);
  });
  return Object.entries(acc)
    .map(([name, weight]) => ({ name, weight }))
    .sort((a, b) => b.weight - a.weight);
}

export function weightOverTime(batches) {
  const acc = {};
  deliveriesFrom(batches).forEach((b) => {
    const month = (b.intake_date || "").slice(0, 7);
    if (!month) return;
    acc[month] = (acc[month] || 0) + Number(b.gross_weight_kg || 0);
  });
  return Object.entries(acc)
    .map(([month, weight]) => ({ month, weight }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

export function filterByRange(batches, range) {
  if (range === "all") return batches;
  const days = { "7d": 7, "30d": 30, "90d": 90, "1y": 365 }[range];
  if (!days) return batches;
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return batches.filter((b) => new Date(b.intake_date).getTime() >= cutoff);
}