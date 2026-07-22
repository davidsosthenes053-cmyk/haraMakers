import { useState, useEffect } from "react";
import { supabase } from "../../supabaseClient";
import Button from "../../components/Button";
import Input from "../../components/Input";
import Modal from "../../components/Modal";
import Select from "../../components/Select";
import { useConfirm } from "../../components/ConfirmDialog";

const EMPTY_FORM = {
  batch_code: "", delivery_code: "", source_id: "", waste_type_id: "",
  gross_weight_kg: "", sorted_weight_kg: "",
  intake_date: new Date().toISOString().slice(0, 10),
  status: "received", notes: "",
};

const STATUS_OPTIONS = [
  { value: "received", label: "Received" },
  { value: "sorted", label: "Sorted" },
  { value: "in_production", label: "In Production" },
  { value: "completed", label: "Completed" },
];

const NEW_DELIVERY = "__new__";

export default function Batches({ profile }) {
  const confirm = useConfirm();
  const [batches, setBatches] = useState([]);
  const [sources, setSources] = useState([]);
  const [wasteTypes, setWasteTypes] = useState([]);
  const [userMap, setUserMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [deliveryPick, setDeliveryPick] = useState(NEW_DELIVERY);
  // when true, the gross field is auto-filled from an existing delivery and locked
  const [grossLocked, setGrossLocked] = useState(false);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      const [b, s, w, u] = await Promise.all([
        supabase.from("batches").select("*").order("created_at", { ascending: false }),
        supabase.from("sources").select("id, name"),
        supabase.from("waste_types").select("id, name"),
        supabase.from("app_users").select("id, full_name"),
      ]);
      if (b.error) throw b.error;
      setBatches(b.data);
      if (s.data) setSources(s.data);
      if (w.data) setWasteTypes(w.data);
      if (u.data) { const map = {}; u.data.forEach((x) => (map[x.id] = x.full_name)); setUserMap(map); }
    } catch (e) {
      setError("Couldn't load batches. Please check your connection and try again.");
    }
    setLoading(false);
  }

  function nameOf(list, id) { const item = list.find((x) => x.id === id); return item ? item.name : "—"; }

  // unique existing delivery codes, for the picker
  const existingDeliveryCodes = [...new Set(batches.map((b) => b.delivery_code).filter(Boolean))];

  // find the gross weight already recorded for a given delivery code
  function grossForDelivery(code) {
    const first = batches.find((b) => b.delivery_code === code);
    return first ? String(first.gross_weight_kg ?? "") : "";
  }

  function openAdd() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, intake_date: new Date().toISOString().slice(0, 10) });
    setDeliveryPick(NEW_DELIVERY);
    setGrossLocked(false);
    setFormError(""); setModalOpen(true);
  }
  function openEdit(b) {
    setEditingId(b.id);
    setForm({
      batch_code: b.batch_code, delivery_code: b.delivery_code || "", source_id: b.source_id, waste_type_id: b.waste_type_id,
      gross_weight_kg: b.gross_weight_kg, sorted_weight_kg: b.sorted_weight_kg ?? "",
      intake_date: b.intake_date, status: b.status, notes: b.notes || "",
    });
    setDeliveryPick(b.delivery_code ? b.delivery_code : NEW_DELIVERY);
    // when editing, don't lock — let them fix it if needed
    setGrossLocked(false);
    setFormError(""); setModalOpen(true);
  }

  // picker change: existing code -> auto-fill gross from that delivery and lock it;
  // "new" -> clear code + gross, unlock so they type fresh
  function onDeliveryPickChange(v) {
    setDeliveryPick(v);
    if (v === NEW_DELIVERY) {
      setForm((f) => ({ ...f, delivery_code: "", gross_weight_kg: "" }));
      setGrossLocked(false);
    } else {
      const g = grossForDelivery(v);
      setForm((f) => ({ ...f, delivery_code: v, gross_weight_kg: g }));
      setGrossLocked(true);
    }
  }

  async function handleSave() {
    if (!form.batch_code.trim()) return setFormError("Batch code is required.");
    if (!form.source_id) return setFormError("Please choose a source.");
    if (!form.waste_type_id) return setFormError("Please choose a waste type.");
    if (form.gross_weight_kg === "" || Number(form.gross_weight_kg) < 0) return setFormError("Enter a valid gross weight.");
    setSaving(true); setFormError("");
    const payload = {
      batch_code: form.batch_code.trim(),
      delivery_code: form.delivery_code.trim() || null,
      source_id: form.source_id, waste_type_id: form.waste_type_id,
      gross_weight_kg: Number(form.gross_weight_kg),
      sorted_weight_kg: form.sorted_weight_kg === "" ? null : Number(form.sorted_weight_kg),
      intake_date: form.intake_date, status: form.status, notes: form.notes.trim() || null,
    };
    try {
      const { error } = editingId
        ? await supabase.from("batches").update(payload).eq("id", editingId)
        : await supabase.from("batches").insert({ ...payload, created_by: profile.id });
      if (error) throw error;
      setModalOpen(false); loadAll();
    } catch (e) {
      setFormError("Couldn't save the batch. Please try again.");
    }
    setSaving(false);
  }

  async function handleDelete(id) {
    const ok = await confirm({ title: "Delete batch?", message: "This cannot be undone.", confirmLabel: "Delete" });
    if (!ok) return;
    try {
      const { error } = await supabase.from("batches").delete().eq("id", id);
      if (error && error.code === "23503") setError("This batch can't be deleted — it's linked to production records.");
      else if (error) throw error;
      else loadAll();
    } catch (e) {
      setError("Couldn't delete the batch. Please try again.");
    }
  }

  function statusLabel(v) { const o = STATUS_OPTIONS.find((x) => x.value === v); return o ? o.label : v; }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-ink">Batches</h2>
          <p className="text-sm text-ink-soft">Incoming waste — group batches from one delivery with the same Delivery Code.</p>
        </div>
        <Button onClick={openAdd}>+ Add Batch</Button>
      </div>

      {error && <div className="mb-4 px-4 py-2 rounded-lg bg-red-50 text-red-600 text-sm">{error}</div>}

      {loading ? (
        <p className="text-ink-faint">Loading…</p>
      ) : batches.length === 0 ? (
        <div className="text-center py-16 text-ink-faint">No batches yet. Click "Add Batch" to log the first one.</div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-ink-soft text-left">
              <tr>
                <th className="px-4 py-3 font-medium">Code</th><th className="px-4 py-3 font-medium">Delivery</th><th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 font-medium">Type</th><th className="px-4 py-3 font-medium">Gross (kg)</th>
                <th className="px-4 py-3 font-medium">Sorted (kg)</th><th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Logged by</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b.id} className="border-t border-gray-100">
                  <td className="px-4 py-3 text-ink font-medium">{b.batch_code}</td>
                  <td className="px-4 py-3 text-ink-soft">{b.delivery_code || "—"}</td>
                  <td className="px-4 py-3 text-ink-soft">{nameOf(sources, b.source_id)}</td>
                  <td className="px-4 py-3 text-ink-soft">{nameOf(wasteTypes, b.waste_type_id)}</td>
                  <td className="px-4 py-3 text-ink-soft">{b.gross_weight_kg}</td>
                  <td className="px-4 py-3 text-ink-soft">{b.sorted_weight_kg ?? "—"}</td>
                  <td className="px-4 py-3 text-ink-soft">{new Date(b.intake_date).toLocaleDateString()}</td>
                  <td className="px-4 py-3"><span className="text-xs px-2 py-1 rounded-full bg-brand-light text-brand font-medium">{statusLabel(b.status)}</span></td>
                  <td className="px-4 py-3 text-ink-soft">{userMap[b.created_by] || "—"}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button onClick={() => openEdit(b)} className="text-brand hover:underline mr-4">Edit</button>
                    <button onClick={() => handleDelete(b.id)} className="text-red-500 hover:underline">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? "Edit Batch" : "Add Batch"}>
        <Input label="Batch Code" value={form.batch_code} onChange={(e) => setForm({ ...form, batch_code: e.target.value })} placeholder="e.g. B-2026-001" />

        <div className="mb-4">
          <label className="block text-sm font-medium text-ink-soft mb-1">Delivery</label>
          <p className="text-xs text-ink-faint mb-2">Pick the delivery this batch came from, or start a new one. Reusing a delivery auto-fills its total weight.</p>
          <Select
            value={deliveryPick}
            onChange={onDeliveryPickChange}
            options={[
              { value: NEW_DELIVERY, label: "➕ New delivery…" },
              ...existingDeliveryCodes.map((c) => ({ value: c, label: c })),
            ]}
          />
          {deliveryPick === NEW_DELIVERY && (
            <div className="mt-2">
              <Input
                label="New Delivery Code"
                value={form.delivery_code}
                onChange={(e) => setForm({ ...form, delivery_code: e.target.value })}
                placeholder="e.g. DEL-001"
              />
            </div>
          )}
        </div>

        <div className="mb-4">
          <label className="block text-sm font-medium text-ink-soft mb-1">Source</label>
          <Select value={form.source_id} onChange={(v) => setForm({ ...form, source_id: v })}
            placeholder="Select a source…" options={sources.map((s) => ({ value: s.id, label: s.name }))} />
        </div>
        <div className="mb-4">
          <label className="block text-sm font-medium text-ink-soft mb-1">Waste Type</label>
          <Select value={form.waste_type_id} onChange={(v) => setForm({ ...form, waste_type_id: v })}
            placeholder="Select a waste type…" options={wasteTypes.map((w) => ({ value: w.id, label: w.name }))} />
        </div>

        <div className="mb-4">
          <label className="block text-sm font-medium text-ink-soft mb-1">
            Gross Weight In (kg) — total delivery weight
          </label>
          <input
            type="number"
            value={form.gross_weight_kg}
            onChange={(e) => setForm({ ...form, gross_weight_kg: e.target.value })}
            disabled={grossLocked}
            placeholder="Total weight of the whole delivery, before sorting"
            className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand focus:ring-1 focus:ring-brand outline-none text-ink disabled:opacity-60 disabled:cursor-not-allowed"
          />
          {grossLocked && (
            <p className="text-xs text-ink-faint mt-1">Auto-filled from this delivery. Locked so all batches in the delivery share the same total.</p>
          )}
        </div>

        <Input label="Sorted Weight (kg) — this type's weight after sorting" type="number" value={form.sorted_weight_kg} onChange={(e) => setForm({ ...form, sorted_weight_kg: e.target.value })} placeholder="Weight of this waste type after sorting" />
        <Input label="Intake Date" type="date" value={form.intake_date} onChange={(e) => setForm({ ...form, intake_date: e.target.value })} />
        <div className="mb-4">
          <label className="block text-sm font-medium text-ink-soft mb-1">Status</label>
          <Select value={form.status} onChange={(v) => setForm({ ...form, status: v })} options={STATUS_OPTIONS} />
        </div>
        <Input label="Notes (optional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        {formError && <p className="text-sm text-red-500 mb-3">{formError}</p>}
        <div className="flex justify-end gap-2 mt-2">
          <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Saving…" : editingId ? "Save Changes" : "Add Batch"}</Button>
        </div>
      </Modal>
    </div>
  );
}