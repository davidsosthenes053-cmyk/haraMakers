import { useState } from "react";
import { useProductionFlow, stockFor, runningDays, PHASES } from "./useProductionFlow";
import { supabase } from "../../supabaseClient";
import Button from "../../components/Button";
import Input from "../../components/Input";
import Modal from "../../components/Modal";
import { useConfirm } from "../../components/ConfirmDialog";

export default function Production({ profile }) {
  const confirm = useConfirm();
  const {
    batches, sources, types, products, movements, history, userMap, loading, error,
    advancePhase, stepBackPhase, finalizeBatch, reopenBatch, deleteBatch, deleteImpact,
    addProduct, uploadPhoto, reload,
  } = useProductionFlow();

  const [openId, setOpenId] = useState(null);
  const [prodModal, setProdModal] = useState(false);
  const [form, setForm] = useState({ batch_id: "", product_name: "", weight_used_kg: "", quantity_made: "", photo_url: "" });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [modalError, setModalError] = useState("");
  const [pageError, setPageError] = useState("");

  const [adjModal, setAdjModal] = useState(false);
  const [adjProduct, setAdjProduct] = useState(null);
  const [adjQty, setAdjQty] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [adjError, setAdjError] = useState("");

  const [histModal, setHistModal] = useState(false);
  const [histProduct, setHistProduct] = useState(null);

  const nameOf = (list, id) => list.find((x) => x.id === id)?.name || "—";

  const batch = openId ? batches.find((b) => b.id === openId) : null;
  const batchProducts = batch ? products.filter((p) => p.batch_id === batch.id) : [];
  const batchHistory = batch ? history.filter((h) => h.batch_id === batch.id) : [];

  async function handleAdvance() { setPageError(""); const err = await advancePhase(batch, profile.id); if (err) setPageError("Couldn't advance the phase. Please try again."); }
  async function handleStepBack() { setPageError(""); const err = await stepBackPhase(batch, profile.id); if (err) setPageError("Couldn't step back. Please try again."); }
  async function handleFinalize() {
    const ok = await confirm({ title: "Finalize batch?", message: `Running days stops at ${runningDays(batch)}. You can still reopen it later if needed.`, confirmLabel: "Finalize", danger: false });
    if (!ok) return;
    setPageError(""); const err = await finalizeBatch(batch); if (err) setPageError("Couldn't finalize the batch. Please try again.");
  }
  async function handleReopen() { setPageError(""); const err = await reopenBatch(batch); if (err) setPageError("Couldn't reopen the batch. Please try again."); }
  async function handleDeleteBatch() {
    const impact = deleteImpact(batch);
    const parts = [];
    if (impact.products) parts.push(`${impact.products} product${impact.products === 1 ? "" : "s"}`);
    if (impact.stock) parts.push(`${impact.stock} stock record${impact.stock === 1 ? "" : "s"}`);
    if (impact.sales) parts.push(`${impact.sales} linked sale${impact.sales === 1 ? "" : "s"}`);
    const detail = parts.length
      ? `This will permanently delete batch ${batch.batch_code}, along with ${parts.join(", ")}. This cannot be undone.`
      : `This will permanently delete batch ${batch.batch_code}. It has no products or records attached. This cannot be undone.`;
    const ok = await confirm({ title: "Delete this batch?", message: detail, confirmLabel: "Delete everything" });
    if (!ok) return;
    setPageError(""); const err = await deleteBatch(batch); if (err) setPageError("Couldn't delete the batch. Please try again."); else setOpenId(null);
  }

  function openProd() { setForm({ batch_id: batch.id, product_name: "", weight_used_kg: "", quantity_made: "", photo_url: "" }); setModalError(""); setProdModal(true); }
  async function saveProd() {
    if (!form.product_name.trim()) return setModalError("Product name required.");
    if (form.weight_used_kg === "" || Number(form.weight_used_kg) < 0) return setModalError("Enter weight used.");
    if (form.quantity_made === "" || Number(form.quantity_made) < 0) return setModalError("Enter quantity made.");
    setSaving(true);
    const err = await addProduct(form, profile.id);
    setSaving(false);
    if (err) setModalError("Couldn't save the product. Please try again."); else setProdModal(false);
  }
  async function handleDeleteProduct(p) {
    const ok = await confirm({ title: "Delete product?", message: `"${p.product_name}" and all its stock records will be removed. This cannot be undone.`, confirmLabel: "Delete" });
    if (!ok) return;
    try {
      const { error } = await supabase.from("products").delete().eq("id", p.id);
      if (error) throw error;
      reload();
    } catch (e) { setPageError("Couldn't delete the product. Please try again."); }
  }
  function openAdj(p) { setAdjProduct(p); setAdjQty(""); setAdjReason(""); setAdjError(""); setAdjModal(true); }
  async function saveAdj() {
    const qty = Number(adjQty);
    if (!adjQty || Number.isNaN(qty) || qty === 0) return setAdjError("Enter a non-zero number (use a minus sign to remove stock, e.g. -3).");
    if (!adjReason.trim()) return setAdjError("A reason is required (e.g. damaged, sample).");
    try {
      const { error } = await supabase.from("stock_movements").insert({ product_id: adjProduct.id, movement_type: "adjustment", quantity: qty, reason: adjReason.trim(), created_by: profile.id });
      if (error) throw error;
      setAdjModal(false); reload();
    } catch (e) { setAdjError("Couldn't save the adjustment. Please try again."); }
  }
  function openHist(p) { setHistProduct(p); setHistModal(true); }

  const histMovements = histProduct
    ? movements.filter((m) => m.product_id === histProduct.id).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    : [];
  const TYPE_LABEL = { production: "Produced", sale: "Sold", adjustment: "Adjustment" };

  if (loading) return <p className="text-ink-faint py-8">Loading…</p>;

  if (!batch) {
    return (
      <div>
        <h1 className="text-xl font-semibold text-ink mb-1">Production</h1>
        <p className="text-ink-soft mb-6">Each batch from Materials, moving through its production phases.</p>
        {error && <div className="mb-4 px-4 py-2 rounded-lg bg-red-50 text-red-600 text-sm">Couldn't load production data. Please refresh and try again.</div>}
        {batches.length === 0 ? (
          <div className="text-center py-16 text-ink-faint">No batches yet. Record one in Materials first.</div>
        ) : (
          <div className="space-y-3">
            {batches.map((b) => (
              <button key={b.id} onClick={() => setOpenId(b.id)}
                className="w-full text-left bg-white rounded-2xl border border-gray-100 p-4 sm:p-5 hover:border-brand transition">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink truncate">{b.batch_code}</p>
                    <p className="text-xs text-ink-faint truncate">
                      {nameOf(sources, b.source_id)} · {nameOf(types, b.waste_type_id)} · {b.finalized_at ? `took ${runningDays(b)} days` : `running ${runningDays(b)} days`}
                    </p>
                  </div>
                  <span className={`shrink-0 text-xs px-3 py-1 rounded-full font-medium ${b.finalized_at ? "bg-brand text-white" : b.production_phase === "Completed" ? "bg-gray-100 text-ink-soft" : "bg-brand-light text-brand"}`}>
                    {b.finalized_at ? `Finalized · ${runningDays(b)}d` : b.production_phase}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  const currentIdx = PHASES.indexOf(batch.production_phase);
  const isFinal = !!batch.finalized_at;

  return (
    <div>
      <button onClick={() => setOpenId(null)} className="text-sm text-ink-soft hover:text-brand mb-4">← Back to all batches</button>
      <h1 className="text-xl font-semibold text-ink mb-1">Batch {batch.batch_code}</h1>
      <p className="text-ink-soft mb-6">
        {nameOf(sources, batch.source_id)} · {nameOf(types, batch.waste_type_id)} · {isFinal ? `took ${runningDays(batch)} days (finalized)` : `running ${runningDays(batch)} days since intake`}
      </p>

      {pageError && <div className="mb-4 px-4 py-2 rounded-lg bg-red-50 text-red-600 text-sm">{pageError}</div>}

      <div className="bg-white rounded-2xl border border-gray-100 p-4 sm:p-5 mb-6">
        <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-1">
          {PHASES.map((ph, i) => (
            <div key={ph} className="flex-1 min-w-[110px]">
              <div className={`text-center text-[11px] py-2 px-1 rounded ${i < currentIdx ? "bg-brand text-white" : i === currentIdx ? "bg-brand-light text-brand font-semibold" : "bg-gray-50 text-ink-faint"}`}>{ph}</div>
            </div>
          ))}
        </div>
        {isFinal ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <span className="text-sm font-medium text-brand">✓ Finalized · this batch took {runningDays(batch)} days</span>
            <Button variant="secondary" onClick={handleReopen}>Reopen to edit</Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {currentIdx > 0 && <Button variant="secondary" onClick={handleStepBack}>← Step back</Button>}
            {batch.production_phase !== "Completed" && <Button onClick={handleAdvance}>Advance to next phase →</Button>}
            {batch.production_phase === "Completed" && <Button onClick={handleFinalize}>✓ Finalize batch</Button>}
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 p-4 sm:p-5 mb-6">
        <h3 className="font-semibold text-ink mb-3">Collection & Assessment (from Materials)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div><span className="text-ink-soft">Source: </span><span className="text-ink">{nameOf(sources, batch.source_id)}</span></div>
          <div><span className="text-ink-soft">Waste type: </span><span className="text-ink">{nameOf(types, batch.waste_type_id)}</span></div>
          <div><span className="text-ink-soft">Gross weight: </span><span className="text-ink">{batch.gross_weight_kg} kg</span></div>
          <div><span className="text-ink-soft">After sorting: </span><span className="text-ink">{batch.sorted_weight_kg ?? "—"} kg</span></div>
          <div><span className="text-ink-soft">Intake date: </span><span className="text-ink">{new Date(batch.intake_date).toLocaleDateString()}</span></div>
          {isFinal && <div><span className="text-ink-soft">Finalized: </span><span className="text-ink">{new Date(batch.finalized_at).toLocaleDateString()}</span></div>}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 p-4 sm:p-5 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <h3 className="font-semibold text-ink">Products made (Upcycling & Production)</h3>
          <Button onClick={openProd}>+ Add Product</Button>
        </div>
        {batchProducts.length === 0 ? (
          <p className="text-ink-faint text-sm">No products recorded from this batch yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[560px]">
              <thead className="text-ink-soft text-left">
                <tr>
                  <th className="py-2 font-medium">Product</th><th className="py-2 font-medium">Weight Used</th>
                  <th className="py-2 font-medium">Made</th><th className="py-2 font-medium">In Stock</th>
                  <th className="py-2 font-medium">By</th><th className="py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {batchProducts.map((p) => (
                  <tr key={p.id} className="border-t border-gray-100">
                    <td className="py-2 text-ink font-medium">
                      <div className="flex items-center gap-2">
                        {p.photo_url && <img src={p.photo_url} alt="" className="h-7 w-7 rounded object-cover" />}
                        {p.product_name}
                      </div>
                    </td>
                    <td className="py-2 text-ink-soft">{p.weight_used_kg} kg</td>
                    <td className="py-2 text-ink-soft">{p.quantity_made}</td>
                    <td className="py-2"><span className="text-xs px-2 py-1 rounded-full bg-brand-light text-brand font-medium">{stockFor(p.id, movements)}</span></td>
                    <td className="py-2 text-ink-soft">{userMap[p.created_by] || "—"}</td>
                    <td className="py-2 text-right whitespace-nowrap">
                      <button onClick={() => openHist(p)} className="text-ink-soft hover:underline mr-3">History</button>
                      <button onClick={() => openAdj(p)} className="text-brand hover:underline mr-3">Adjust</button>
                      <button onClick={() => handleDeleteProduct(p)} className="text-red-500 hover:underline">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 p-4 sm:p-5 mb-6">
        <h3 className="font-semibold text-ink mb-3">Phase timeline</h3>
        <div className="space-y-1 text-sm">
          <div className="text-ink-soft">Intake · {new Date(batch.intake_date).toLocaleDateString()}</div>
          {batchHistory.length === 0 ? (
            <p className="text-ink-faint">Not advanced past the first phase yet.</p>
          ) : batchHistory.map((h) => (
            <div key={h.id} className="text-ink-soft">Moved to <span className="text-ink">{h.phase}</span> · {new Date(h.moved_at).toLocaleDateString()} · {userMap[h.moved_by] || "—"}</div>
          ))}
          {isFinal && <div className="text-brand font-medium">Finalized · {new Date(batch.finalized_at).toLocaleDateString()} · took {runningDays(batch)} days</div>}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-red-100 p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="font-semibold text-ink">Delete this batch</h3>
            <p className="text-sm text-ink-soft">Removes the batch, its products, and all stock records. Use only for test or wrong entries.</p>
          </div>
          <Button variant="secondary" onClick={handleDeleteBatch} className="text-red-500 shrink-0">Delete batch</Button>
        </div>
      </div>

      <Modal open={prodModal} onClose={() => setProdModal(false)} title="Add Product from this Batch">
        <Input label="Product Name" value={form.product_name} onChange={(e) => setForm({ ...form, product_name: e.target.value })} placeholder="e.g. Tote bag, Pouch" />
        <Input label="Weight Used (kg)" type="number" value={form.weight_used_kg} onChange={(e) => setForm({ ...form, weight_used_kg: e.target.value })} />
        <Input label="Quantity Made" type="number" value={form.quantity_made} onChange={(e) => setForm({ ...form, quantity_made: e.target.value })} />
        <div className="mb-4">
          <label className="block text-sm font-medium text-ink-soft mb-1">Product Photo (optional)</label>
          <input type="file" accept="image/*" capture="environment"
            onChange={async (e) => {
              const file = e.target.files?.[0]; if (!file) return;
              setUploading(true); setModalError("");
              try { const url = await uploadPhoto(file); setForm((f) => ({ ...f, photo_url: url })); }
              catch (err) { setModalError("Upload failed. Please try a different photo or try again."); }
              setUploading(false);
            }}
            className="w-full text-sm text-ink-soft" />
          {uploading && <p className="text-xs text-ink-faint mt-1">Uploading…</p>}
          {form.photo_url && !uploading && <img src={form.photo_url} alt="" className="mt-2 h-16 w-16 rounded object-cover" />}
        </div>
        {modalError && <p className="text-sm text-red-500 mb-3">{modalError}</p>}
        <div className="flex justify-end gap-2 mt-2">
          <Button variant="secondary" onClick={() => setProdModal(false)}>Cancel</Button>
          <Button onClick={saveProd} disabled={saving || uploading}>{saving ? "Saving…" : "Add Product"}</Button>
        </div>
      </Modal>

      <Modal open={adjModal} onClose={() => setAdjModal(false)} title={`Adjust Stock — ${adjProduct?.product_name || ""}`}>
        <p className="text-sm text-ink-soft mb-4">For damage, samples, or corrections only. Use a minus sign to remove (e.g. <span className="text-ink">-3</span>). Sales are handled in Finance.</p>
        <Input label="Quantity change" type="number" value={adjQty} onChange={(e) => setAdjQty(e.target.value)} placeholder="e.g. -3" />
        <Input label="Reason (required)" value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="e.g. Damaged in storage" />
        {adjError && <p className="text-sm text-red-500 mb-3">{adjError}</p>}
        <div className="flex justify-end gap-2 mt-2">
          <Button variant="secondary" onClick={() => setAdjModal(false)}>Cancel</Button>
          <Button onClick={saveAdj}>Save Adjustment</Button>
        </div>
      </Modal>

      <Modal open={histModal} onClose={() => setHistModal(false)} title={`Stock History — ${histProduct?.product_name || ""}`}>
        {histMovements.length === 0 ? (
          <p className="text-ink-faint text-sm">No movements recorded.</p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-auto">
            {histMovements.map((m) => (
              <div key={m.id} className="border-b border-gray-100 pb-2">
                <p className="text-sm text-ink font-medium">{TYPE_LABEL[m.movement_type] || m.movement_type}<span className={`ml-2 ${m.quantity < 0 ? "text-red-500" : "text-brand"}`}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</span></p>
                {m.reason && <p className="text-xs text-ink-soft">Reason: {m.reason}</p>}
                <p className="text-xs text-ink-faint">{new Date(m.created_at).toLocaleString()} · {userMap[m.created_by] || "—"}</p>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}