// Turns raw batch rows into the summaries History and Dashboard display.
// No UI here — just calculations, reused wherever trends are shown.

export function totalGrossWeight(batches) {
  return batches.reduce((sum, b) => sum + Number(b.gross_weight_kg || 0), 0);
}

export function totalSortedWeight(batches) {
  return batches.reduce((sum, b) => sum + Number(b.sorted_weight_kg || 0), 0);
}

// Group total gross weight by source name → [{ name, weight }]
export function weightBySource(batches, sourceMap) {
  const acc = {};
  batches.forEach((b) => {
    const name = sourceMap[b.source_id] || "Unknown";
    acc[name] = (acc[name] || 0) + Number(b.gross_weight_kg || 0);
  });
  return Object.entries(acc)
    .map(([name, weight]) => ({ name, weight }))
    .sort((a, b) => b.weight - a.weight);
}

// Group total gross weight by waste type name → [{ name, weight }]
export function weightByType(batches, typeMap) {
  const acc = {};
  batches.forEach((b) => {
    const name = typeMap[b.waste_type_id] || "Unknown";
    acc[name] = (acc[name] || 0) + Number(b.gross_weight_kg || 0);
  });
  return Object.entries(acc)
    .map(([name, weight]) => ({ name, weight }))
    .sort((a, b) => b.weight - a.weight);
}

// Total gross weight received per month → [{ month, weight }] oldest→newest
export function weightOverTime(batches) {
  const acc = {};
  batches.forEach((b) => {
    const month = (b.intake_date || "").slice(0, 7); // "2026-07"
    if (!month) return;
    acc[month] = (acc[month] || 0) + Number(b.gross_weight_kg || 0);
  });
  return Object.entries(acc)
    .map(([month, weight]) => ({ month, weight }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

// Filter batches to a time window: "all" | "7d" | "30d" | "90d" | "1y"
export function filterByRange(batches, range) {
  if (range === "all") return batches;
  const days = { "7d": 7, "30d": 30, "90d": 90, "1y": 365 }[range];
  if (!days) return batches;
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return batches.filter((b) => new Date(b.intake_date).getTime() >= cutoff);
}