// Turns raw batch rows into the summaries History and Dashboard display.
// No UI here — just calculations, reused wherever trends are shown.

// Count each delivery's GROSS weight once. Batches sharing a delivery_code are one
// physical delivery (same gross entered on each). Batches with no code are their own
// standalone delivery. Only gross/collected is de-duplicated — sorted stays per-batch.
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

// Total gross received — counted once per delivery.
export function totalGrossWeight(batches) {
  return deliveriesFrom(batches).reduce((sum, b) => sum + Number(b.gross_weight_kg || 0), 0);
}

// Total sorted (usable) — genuinely per-batch, summed normally.
export function totalSortedWeight(batches) {
  return batches.reduce((sum, b) => sum + Number(b.sorted_weight_kg || 0), 0);
}

// Group gross weight by source name → [{ name, weight }]. Gross counted once per delivery.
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

// Group by waste type name → [{ name, weight }].
// This uses SORTED weight (each batch is one type's real sorted amount), so it stays
// per-batch — gross-dedup does NOT apply here, because "by type" is only meaningful
// after sorting, and each batch already holds its own type's sorted weight.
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

// Total gross received per month → [{ month, weight }] oldest→newest. Gross counted once per delivery.
export function weightOverTime(batches) {
  const acc = {};
  deliveriesFrom(batches).forEach((b) => {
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