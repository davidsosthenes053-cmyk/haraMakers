import { useState, useEffect } from "react";
import { supabase } from "../../supabaseClient";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import Card from "../../components/Card";
import Button from "../../components/Button";
import Select from "../../components/Select";

// sales: unit_price column holds the TOTAL amount per sale (matches Finance). expenses: amount.
const saleAmount = (s) => Number(s.unit_price || 0);
const expenseAmount = (e) => Number(e.amount || 0);

const CO2_FACTORS = [
  { match: "pet", factor: 2.0, range: "1.5–2.5" },
  { match: "hdpe", factor: 1.4, range: "1.0–1.8" },
  { match: "ldpe", factor: 1.8, range: "1.3–2.1" },
  { match: "polypropylene", factor: 1.5, range: "1.1–1.9" },
  { match: "pp", factor: 1.5, range: "1.1–1.9" },
  { match: "polystyrene", factor: 2.3, range: "1.8–2.8" },
  { match: "ps", factor: 2.3, range: "1.8–2.8" },
  { match: "mixed", factor: 1.0, range: "0.7–1.4" },
];
const CO2_DEFAULT = 1.5;
const CO2_DEFAULT_RANGE = "1.0–2.0";
function co2FactorFor(typeName) {
  const n = (typeName || "").toLowerCase();
  const hit = CO2_FACTORS.find((f) => n.includes(f.match));
  return hit ? hit : { factor: CO2_DEFAULT, range: CO2_DEFAULT_RANGE };
}
const KM_PER_KG_CO2 = 1000 / 180;
const TREES_PER_KG_CO2 = 1 / 21;

// Count each delivery's gross weight ONCE. Batches sharing a delivery_code are one
// physical delivery (same gross entered on each). Batches without a code are treated
// as their own standalone delivery. Sorted weights are always per-batch and are summed
// normally — only gross/collected is de-duplicated here.
function deliveriesFrom(list) {
  const seen = new Set();
  const deliveries = [];
  list.forEach((b) => {
    if (b.delivery_code) {
      if (!seen.has(b.delivery_code)) {
        seen.add(b.delivery_code);
        deliveries.push(b);
      }
    } else {
      deliveries.push(b);
    }
  });
  return deliveries;
}

const monthKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`; };
const monthLabel = (key) => { const [y, m] = key.split("-"); return new Date(Number(y), Number(m) - 1).toLocaleDateString(undefined, { month: "short", year: "2-digit" }); };
const kg = (n) => `${Number(n || 0).toLocaleString()} kg`;
const rm = (n) => `RM ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function Kpi({ label, value, sub }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5">
      <p className="text-xs text-ink-soft mb-1">{label}</p>
      <p className="text-2xl font-semibold text-ink">{value}</p>
      {sub && <p className="text-xs text-ink-faint mt-1">{sub}</p>}
    </div>
  );
}

function BarRow({ label, value, max, suffix }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="mb-3">
      <div className="flex justify-between text-xs mb-1">
        <span className="text-ink-soft">{label}</span>
        <span className="text-ink font-medium">{value.toLocaleString()}{suffix || ""}</span>
      </div>
      <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
        <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function Dashboard({ profile, onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [esgSource, setEsgSource] = useState("");
  const [pdfError, setPdfError] = useState("");

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true); setLoadError("");
    try {
      const [b, s, t, p, m, sa, ex, au] = await Promise.all([
        supabase.from("batches").select("*"),
        supabase.from("sources").select("id, name"),
        supabase.from("waste_types").select("id, name"),
        supabase.from("products").select("*"),
        supabase.from("stock_movements").select("*"),
        supabase.from("sales").select("*"),
        supabase.from("expenses").select("*"),
        supabase.from("app_users").select("id, full_name, role, is_active"),
      ]);
      const firstErr = [b, s, t, p, m, sa, ex, au].find((r) => r.error);
      if (firstErr) throw firstErr.error;
      setData({
        batches: b.data || [], sources: s.data || [], types: t.data || [],
        products: p.data || [], movements: m.data || [], sales: sa.data || [],
        expenses: ex.data || [], users: au.data || [],
      });
    } catch (e) {
      setLoadError("Couldn't load the dashboard. Please check your connection and try again.");
    }
    setLoading(false);
  }

  if (loading) return <p className="text-ink-faint py-8">Loading…</p>;

  if (loadError) {
    return (
      <div className="text-center py-16">
        <p className="text-ink font-medium mb-2">Something went wrong</p>
        <p className="text-ink-soft text-sm mb-4">{loadError}</p>
        <Button onClick={load}>Try again</Button>
      </div>
    );
  }

  const { batches, sources, types, products, movements, sales, expenses, users } = data;
  const nameOf = (list, id) => list.find((x) => x.id === id)?.name || "—";

  // gross/collected is de-duplicated per delivery; sorted stays per-batch
  const collectedDeliveries = deliveriesFrom(batches);
  const totalCollected = collectedDeliveries.reduce((s, b) => s + Number(b.gross_weight_kg || 0), 0);
  const totalDiverted = batches.reduce((s, b) => s + Number(b.sorted_weight_kg || 0), 0);
  const productsMade = products.reduce((s, p) => s + Number(p.quantity_made || 0), 0);
  const currentStock = movements.reduce((s, m) => s + Number(m.quantity || 0), 0);
  const batchesFinal = batches.filter((b) => b.finalized_at).length;
  const revenue = sales.reduce((s, x) => s + saleAmount(x), 0);
  const expenseTotal = expenses.reduce((s, x) => s + expenseAmount(x), 0);
  const net = revenue - expenseTotal;

  const collectedByMonth = {};
  collectedDeliveries.forEach((b) => { const k = monthKey(b.intake_date); collectedByMonth[k] = (collectedByMonth[k] || 0) + Number(b.gross_weight_kg || 0); });
  const collectedRows = Object.keys(collectedByMonth).sort().map((k) => ({ label: monthLabel(k), value: Math.round(collectedByMonth[k]) }));
  const collectedMax = Math.max(1, ...collectedRows.map((r) => r.value));

  const madeByMonth = {};
  products.forEach((p) => { const d = p.production_date || p.created_at; if (!d) return; const k = monthKey(d); madeByMonth[k] = (madeByMonth[k] || 0) + Number(p.quantity_made || 0); });
  const madeRows = Object.keys(madeByMonth).sort().map((k) => ({ label: monthLabel(k), value: madeByMonth[k] }));
  const madeMax = Math.max(1, ...madeRows.map((r) => r.value));

  const revByMonth = {};
  sales.forEach((s) => { const d = s.sale_date || s.created_at; if (!d) return; const k = monthKey(d); revByMonth[k] = (revByMonth[k] || 0) + saleAmount(s); });
  const revRows = Object.keys(revByMonth).sort().map((k) => ({ label: monthLabel(k), value: Math.round(revByMonth[k]) }));
  const revMax = Math.max(1, ...revRows.map((r) => r.value));

  const byType = {};
  batches.forEach((b) => { const n = nameOf(types, b.waste_type_id); byType[n] = (byType[n] || 0) + Number(b.sorted_weight_kg || b.gross_weight_kg || 0); });
  const typeRows = Object.entries(byType).map(([label, value]) => ({ label, value: Math.round(value) })).sort((a, b) => b.value - a.value);
  const typeMax = Math.max(1, ...typeRows.map((r) => r.value));

  const bySource = {};
  collectedDeliveries.forEach((b) => { const n = nameOf(sources, b.source_id); bySource[n] = (bySource[n] || 0) + Number(b.gross_weight_kg || 0); });
  const sourceRows = Object.entries(bySource).map(([label, value]) => ({ label, value: Math.round(value) })).sort((a, b) => b.value - a.value);
  const sourceMax = Math.max(1, ...sourceRows.map((r) => r.value));

  function generateESGReport() {
    setPdfError("");
    try {
      const scoped = esgSource ? batches.filter((b) => b.source_id === esgSource) : batches;
      const scopeName = esgSource ? nameOf(sources, esgSource) : "All sources (enterprise-wide)";
      const scopeBatchIds = new Set(scoped.map((b) => b.id));
      const scopedProducts = products.filter((p) => scopeBatchIds.has(p.batch_id));
      const scopedProductIds = new Set(scopedProducts.map((p) => p.id));
      const scopedSales = sales.filter((s) => scopedProductIds.has(s.product_id));

      // collected de-duplicated per delivery; diverted stays per-batch
      const scopedDeliveries = deliveriesFrom(scoped);
      const collected = scopedDeliveries.reduce((s, b) => s + Number(b.gross_weight_kg || 0), 0);
      const diverted = scoped.reduce((s, b) => s + Number(b.sorted_weight_kg || 0), 0);
      const residual = Math.max(0, collected - diverted);
      const diversionRate = collected > 0 ? (diverted / collected) * 100 : 0;
      const madeUnits = scopedProducts.reduce((s, p) => s + Number(p.quantity_made || 0), 0);
      const finalCount = scoped.filter((b) => b.finalized_at).length;
      const completionRate = scoped.length > 0 ? (finalCount / scoped.length) * 100 : 0;

      const matMap = {};
      scoped.forEach((b) => {
        const n = nameOf(types, b.waste_type_id);
        const w = Number(b.sorted_weight_kg || b.gross_weight_kg || 0);
        matMap[n] = (matMap[n] || 0) + w;
      });
      let co2Total = 0;
      const materialTable = Object.entries(matMap).map(([mat, w]) => {
        const { factor, range } = co2FactorFor(mat);
        const co2 = w * factor;
        co2Total += co2;
        return [mat, kg(Math.round(w)), `${factor.toFixed(1)} (${range})`, `${co2.toLocaleString(undefined, { maximumFractionDigits: 1 })} kg`];
      }).sort((a, b) => parseFloat(b[1]) - parseFloat(a[1]));

      const kmEquiv = co2Total * KM_PER_KG_CO2;
      const treesEquiv = co2Total * TREES_PER_KG_CO2;

      const sourcesEngaged = esgSource ? 1 : new Set(scoped.map((b) => b.source_id)).size;
      const buyerReach = new Set(scopedSales.map((s) => s.buyer_name || s.buyer_type).filter(Boolean)).size;
      const scopedRevenue = scopedSales.reduce((s, x) => s + saleAmount(x), 0);

      const activeUsers = users.filter((u) => u.is_active).length;
      const adminCount = users.filter((u) => u.role === "administrator").length;
      const opCount = users.filter((u) => u.role === "operator").length;
      const attributedBatches = scoped.filter((b) => b.created_by).length;
      const attributionRate = scoped.length > 0 ? (attributedBatches / scoped.length) * 100 : 0;

      const dates = scoped.map((b) => new Date(b.intake_date)).sort((a, b) => a - b);
      const periodStart = dates.length ? dates[0].toLocaleDateString() : "—";
      const periodEnd = dates.length ? dates[dates.length - 1].toLocaleDateString() : "—";

      const doc = new jsPDF();
      const today = new Date().toLocaleDateString();
      const green = [22, 163, 74];
      const dark = [40, 40, 40];
      const grey = [110, 110, 110];
      let y;

      doc.setFillColor(...green);
      doc.rect(0, 0, 210, 70, "F");
      doc.setTextColor(255);
      doc.setFontSize(26); doc.text("Hara Makers", 14, 34);
      doc.setFontSize(15); doc.text("Environmental, Social & Governance Report", 14, 46);
      doc.setFontSize(10); doc.text("Self-reported ESG disclosure", 14, 55);

      doc.setTextColor(...dark); doc.setFontSize(11);
      y = 90;
      const coverLines = [
        ["Reporting entity", "Hara Makers — Malaysian social enterprise (plastic waste upcycling)"],
        ["Report scope", scopeName],
        ["Reporting period", `${periodStart} to ${periodEnd}`],
        ["Date of issue", today],
        ["Prepared by", profile?.full_name || "Hara Makers management"],
        ["Basis of preparation", "Self-reported from live operational records; unaudited"],
      ];
      coverLines.forEach(([k, v]) => {
        doc.setTextColor(...grey); doc.setFontSize(9); doc.text(k.toUpperCase(), 14, y);
        doc.setTextColor(...dark); doc.setFontSize(11); doc.text(v, 14, y + 6);
        y += 16;
      });
      doc.setDrawColor(...green); doc.setLineWidth(0.5); doc.line(14, y + 2, 196, y + 2);
      y += 12;
      doc.setFontSize(9); doc.setTextColor(...grey);
      doc.text(doc.splitTextToSize(
        "This report follows GRI-referenced disclosure principles and maps outcomes to UN Sustainable Development Goals 8 (Decent Work & Economic Growth), 12 (Responsible Consumption & Production) and 13 (Climate Action). It is a self-reported disclosure prepared from Hara Makers' operational system of record and has not been externally assured. Estimated figures are identified as such with methodology stated in Section 4. Where operational data for an indicator is not yet collected, this is disclosed rather than omitted, consistent with completeness and transparency principles.",
        182), 14, y);

      doc.addPage();
      doc.setTextColor(...green); doc.setFontSize(15);
      doc.text("1. Environmental (SDG 12 & 13)", 14, 20);
      doc.setDrawColor(...green); doc.line(14, 23, 196, 23);
      doc.setTextColor(...dark); doc.setFontSize(11);
      doc.text("1.1 Waste diversion", 14, 33);
      autoTable(doc, {
        startY: 37,
        head: [["Indicator", "Value"]],
        body: [
          ["Total plastic waste collected", kg(collected)],
          ["Waste sorted & diverted for upcycling", kg(diverted)],
          ["Residual (not diverted)", kg(residual)],
          ["Diversion rate", `${diversionRate.toFixed(1)}%`],
          ["Products upcycled (units)", madeUnits.toLocaleString()],
          ["Distinct product lines", scopedProducts.length.toLocaleString()],
        ],
        theme: "striped", headStyles: { fillColor: green },
      });

      y = doc.lastAutoTable.finalY + 8;
      doc.setFontSize(11); doc.text("1.2 Estimated avoided emissions, by material", 14, y);
      autoTable(doc, {
        startY: y + 4,
        head: [["Material", "Diverted", "Factor kg CO2e/kg (range)", "Est. CO2e avoided"]],
        body: materialTable.length ? materialTable : [["No data", "—", "—", "—"]],
        foot: [["Total avoided emissions", kg(Math.round(diverted)), "", `${co2Total.toLocaleString(undefined, { maximumFractionDigits: 1 })} kg CO2e`]],
        theme: "striped", headStyles: { fillColor: green }, footStyles: { fillColor: [230, 245, 234], textColor: dark, fontStyle: "bold" },
        styles: { fontSize: 9 },
      });

      y = doc.lastAutoTable.finalY + 6;
      doc.setFontSize(9); doc.setTextColor(...dark);
      doc.text("1.3 In context", 14, y);
      y += 4;
      doc.setFontSize(9); doc.setTextColor(...grey);
      doc.text(doc.splitTextToSize(
        `The estimated ${co2Total.toLocaleString(undefined, { maximumFractionDigits: 0 })} kg CO2e avoided is broadly equivalent to taking a passenger car off the road for about ${kmEquiv.toLocaleString(undefined, { maximumFractionDigits: 0 })} km, or the annual carbon sequestration of roughly ${treesEquiv.toLocaleString(undefined, { maximumFractionDigits: 0 })} mature trees.`,
        182), 14, y);
      y += 12;
      doc.setFontSize(8);
      doc.text(doc.splitTextToSize(
        "IMPORTANT — emissions scope: figures in 1.2 are AVOIDED (beyond-value-chain) emissions under an avoided-burden life-cycle approach. They are NOT Scope 1, 2 or 3 inventory emissions and must not be reported as such, nor used for statutory carbon accounting or offset claims without independent verification. Full methodology in Section 4.",
        182), 14, y);

      doc.addPage();
      doc.setTextColor(...green); doc.setFontSize(15);
      doc.text("2. Social (SDG 8)", 14, 20);
      doc.setDrawColor(...green); doc.line(14, 23, 196, 23);
      doc.setTextColor(...dark); doc.setFontSize(11);
      doc.text("2.1 Community & economic reach", 14, 33);
      autoTable(doc, {
        startY: 37,
        head: [["Indicator", "Value"]],
        body: [
          ["Collection sources / community partners engaged", sourcesEngaged.toLocaleString()],
          ["Distinct buyers reached", buyerReach.toLocaleString()],
          ["Revenue attributable to scope", rm(scopedRevenue)],
          ["Products created (livelihood output)", madeUnits.toLocaleString()],
        ],
        theme: "striped", headStyles: { fillColor: green },
      });
      y = doc.lastAutoTable.finalY + 8;
      doc.setFontSize(11); doc.setTextColor(...dark);
      doc.text("2.2 Workforce & livelihoods", 14, y);
      autoTable(doc, {
        startY: y + 4,
        head: [["Indicator", "Status"]],
        body: [
          ["Jobs created / supported", "Data collection in progress"],
          ["Fair-wage / living-wage verification", "Data collection in progress"],
          ["Workforce demographics (gender, local hire)", "Data collection in progress"],
          ["Health & safety incidents", "Data collection in progress"],
        ],
        theme: "striped", headStyles: { fillColor: green },
      });
      y = doc.lastAutoTable.finalY + 6;
      doc.setFontSize(8); doc.setTextColor(...grey);
      doc.text(doc.splitTextToSize(
        "Workforce indicators are disclosed as in-progress in line with completeness and transparency principles. These metrics may be supplemented by the entity's HR records for the reporting period. Establishing systematic in-platform collection of these indicators is a stated priority for the next reporting cycle.",
        182), 14, y);

      doc.addPage();
      doc.setTextColor(...green); doc.setFontSize(15);
      doc.text("3. Governance & Data Integrity", 14, 20);
      doc.setDrawColor(...green); doc.line(14, 23, 196, 23);
      doc.setTextColor(...dark); doc.setFontSize(11);
      doc.text("3.1 Controls & record integrity", 14, 33);
      autoTable(doc, {
        startY: 37,
        head: [["Indicator", "Value"]],
        body: [
          ["Active system users", activeUsers.toLocaleString()],
          ["Role separation (admin / operator)", `${adminCount} / ${opCount}`],
          ["Access control", "Role-based; database row-level security enforced"],
          ["Batches with attributed author", `${attributedBatches} of ${scoped.length} (${attributionRate.toFixed(0)}%)`],
          ["Batch completion rate", `${completionRate.toFixed(1)}%`],
          ["System of record", "Live operational platform; event-based stock ledger"],
        ],
        theme: "striped", headStyles: { fillColor: green },
      });
      y = doc.lastAutoTable.finalY + 8;
      doc.setFontSize(11); doc.text("3.2 Batch-level detail (scope)", 14, y);
      autoTable(doc, {
        startY: y + 4,
        head: [["Batch", "Delivery", "Material", "Collected", "Diverted", "Status"]],
        body: scoped.length ? scoped.map((b) => [
          b.batch_code, b.delivery_code || "—", nameOf(types, b.waste_type_id),
          kg(Number(b.gross_weight_kg || 0)), kg(Number(b.sorted_weight_kg || 0)),
          b.finalized_at ? "Completed" : (b.production_phase || "In progress"),
        ]) : [["No batches in scope", "", "", "", "", ""]],
        theme: "striped", headStyles: { fillColor: green }, styles: { fontSize: 8 },
      });

      doc.addPage();
      doc.setTextColor(...green); doc.setFontSize(15);
      doc.text("4. Methodology, Scope & Assurance", 14, 20);
      doc.setDrawColor(...green); doc.line(14, 23, 196, 23);
      doc.setFontSize(9); doc.setTextColor(...grey);
      y = 32;
      const blocks = [
        ["Reporting boundary", `This report covers ${scopeName} for the period ${periodStart} to ${periodEnd}, defined by batch intake dates. Where "enterprise-wide" is selected, all recorded sources are included.`],
        ["Diversion metrics", "Collected weight is counted once per delivery (batches sharing a delivery code represent one physical delivery). Diversion rate = sorted (diverted) weight / gross collected weight, from recorded batch weights. Products and units reflect recorded production entries."],
        ["Carbon methodology", "Avoided emissions use an avoided-burden life-cycle approach (cradle-to-gate), estimating kg CO2e avoided per kg diverted versus virgin production with landfill/incineration end-of-life. Per-material point factors are conservative mid-points of published recycling LCA ranges (shown alongside each factor). Unmatched materials use a default of " + CO2_DEFAULT + " kg CO2e/kg (range " + CO2_DEFAULT_RANGE + ")."],
        ["Emissions scope classification", "Avoided emissions are a beyond-value-chain benefit and are NOT part of the entity's Scope 1, 2 or 3 GHG inventory. They are presented for impact context only and are not offset credits."],
        ["Equivalences", "Contextual equivalences use standard references (~180 g CO2e per vehicle-km; ~21 kg CO2e sequestered per mature tree per year) and are illustrative."],
        ["Financial figures", "Revenue reflects recorded sales; expenses reflect recorded costs, in Malaysian Ringgit (RM), unaudited."],
        ["Data integrity", "Records are attributed to named users under role-based access control with database-level row security. Figures are reproducible from source records at the time of issue."],
        ["Assurance status", "This report is self-reported and has NOT been externally audited or assured. It is intended for stakeholder impact communication and may be supplemented by the entity's own verified HR and financial records."],
        ["Framework reference", "Prepared with reference to GRI disclosure principles; outcomes mapped to UN SDGs 8, 12 and 13."],
      ];
      blocks.forEach(([h, t]) => {
        doc.setTextColor(...dark); doc.setFontSize(9.5); doc.setFont(undefined, "bold");
        doc.text(h, 14, y); doc.setFont(undefined, "normal");
        doc.setTextColor(...grey); doc.setFontSize(8.5);
        const lines = doc.splitTextToSize(t, 182);
        doc.text(lines, 14, y + 4.5);
        y += 4.5 + lines.length * 4 + 5;
      });

      const pageCount = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(7); doc.setTextColor(...grey);
        doc.text(`Hara Makers ESG Report · ${scopeName} · ${today}`, 14, 290);
        doc.text(`Page ${i} of ${pageCount}`, 180, 290);
      }

      const safeName = scopeName.replace(/[^a-z0-9]/gi, "_");
      doc.save(`HaraMakers_ESG_${safeName}_${today.replace(/\//g, "-")}.pdf`);
    } catch (e) {
      setPdfError("Couldn't generate the report. Please try again.");
    }
  }

  const shortcuts = [
    { key: "materials", label: "Materials", desc: "Log intake & batches" },
    { key: "production", label: "Production", desc: "Move batches through phases" },
    { key: "finance", label: "Finance", desc: "Expenses & sales" },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl font-semibold text-ink mb-1">Dashboard</h1>
          <p className="text-ink-soft">Welcome back{profile?.full_name ? `, ${profile.full_name}` : ""}. Here's the current picture.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-48">
            <Select value={esgSource} onChange={(v) => setEsgSource(v)}
              options={[{ value: "", label: "Whole enterprise" }, ...sources.map((s) => ({ value: s.id, label: s.name }))]} />
          </div>
          <Button onClick={generateESGReport}>⬇ ESG Report</Button>
        </div>
      </div>

      {pdfError && <div className="mb-4 px-4 py-2 rounded-lg bg-red-50 text-red-600 text-sm">{pdfError}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <Kpi label="Waste collected" value={kg(totalCollected)} sub={`${collectedDeliveries.length} deliveries`} />
        <Kpi label="Waste diverted" value={kg(totalDiverted)} sub="sorted for upcycling" />
        <Kpi label="Products made" value={productsMade.toLocaleString()} sub={`${products.length} product lines`} />
        <Kpi label="In stock now" value={currentStock.toLocaleString()} sub="units across all products" />
        <Kpi label="Revenue" value={rm(revenue)} sub={`${sales.length} sales`} />
        <Kpi label="Expenses" value={rm(expenseTotal)} sub={`${expenses.length} entries`} />
        <Kpi label="Net" value={rm(net)} sub={net >= 0 ? "surplus" : "deficit"} />
        <Kpi label="Batches done" value={batchesFinal.toLocaleString()} sub={`of ${batches.length} total`} />
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-6">
        <Card>
          <h3 className="font-semibold text-ink mb-4">Waste collected by month</h3>
          {collectedRows.length === 0 ? <p className="text-ink-faint text-sm">No intake recorded yet.</p> :
            collectedRows.map((r) => <BarRow key={r.label} label={r.label} value={r.value} max={collectedMax} suffix=" kg" />)}
        </Card>
        <Card>
          <h3 className="font-semibold text-ink mb-4">Products made by month</h3>
          {madeRows.length === 0 ? <p className="text-ink-faint text-sm">No products recorded yet.</p> :
            madeRows.map((r) => <BarRow key={r.label} label={r.label} value={r.value} max={madeMax} />)}
        </Card>
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-6">
        <Card>
          <h3 className="font-semibold text-ink mb-4">Waste diverted by type</h3>
          {typeRows.length === 0 ? <p className="text-ink-faint text-sm">No data yet.</p> :
            typeRows.map((r) => <BarRow key={r.label} label={r.label} value={r.value} max={typeMax} suffix=" kg" />)}
        </Card>
        <Card>
          <h3 className="font-semibold text-ink mb-4">Revenue by month</h3>
          {revRows.length === 0 ? <p className="text-ink-faint text-sm">No sales recorded yet.</p> :
            revRows.map((r) => <BarRow key={r.label} label={r.label} value={r.value} max={revMax} suffix=" RM" />)}
        </Card>
      </div>

      <Card className="mb-6">
        <h3 className="font-semibold text-ink mb-4">Collected by source</h3>
        {sourceRows.length === 0 ? <p className="text-ink-faint text-sm">No data yet.</p> :
          sourceRows.map((r) => <BarRow key={r.label} label={r.label} value={r.value} max={sourceMax} suffix=" kg" />)}
      </Card>

      <Card>
        <h3 className="font-semibold text-ink mb-4">Quick actions</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {shortcuts.map((s) => (
            <button key={s.key} onClick={() => onNavigate?.(s.key)}
              className="text-left p-4 rounded-xl border border-gray-100 hover:border-brand transition">
              <p className="font-medium text-ink">{s.label}</p>
              <p className="text-xs text-ink-soft">{s.desc}</p>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}