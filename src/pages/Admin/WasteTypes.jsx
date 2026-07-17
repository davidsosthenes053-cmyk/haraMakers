import { useState, useEffect } from "react";
import { supabase } from "../../supabaseClient";
import Button from "../../components/Button";
import Input from "../../components/Input";
import Modal from "../../components/Modal";
import { useConfirm } from "../../components/ConfirmDialog";

const EMPTY_FORM = { name: "", category: "plastic", is_priority: false, notes: "" };

export default function WasteTypes({ profile }) {
  const confirm = useConfirm();
  const [types, setTypes] = useState([]);
  const [userMap, setUserMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => { load(); loadUsers(); }, []);

  async function load() {
    setLoading(true); setError("");
    try {
      const { data, error } = await supabase.from("waste_types").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      setTypes(data);
    } catch (e) { setError("Couldn't load waste types. Please try again."); }
    setLoading(false);
  }
  async function loadUsers() {
    const { data } = await supabase.from("app_users").select("id, full_name");
    if (data) { const map = {}; data.forEach((u) => (map[u.id] = u.full_name)); setUserMap(map); }
  }

  function openAdd() { setEditingId(null); setForm(EMPTY_FORM); setFormError(""); setModalOpen(true); }
  function openEdit(t) {
    setEditingId(t.id);
    setForm({ name: t.name, category: t.category, is_priority: t.is_priority, notes: t.notes || "" });
    setFormError(""); setModalOpen(true);
  }

  async function handleSave() {
    if (!form.name.trim()) { setFormError("Name is required."); return; }
    setSaving(true); setFormError("");
    const payload = { name: form.name.trim(), category: form.category.trim() || "plastic", is_priority: form.is_priority, notes: form.notes.trim() || null };
    try {
      const { error } = editingId
        ? await supabase.from("waste_types").update(payload).eq("id", editingId)
        : await supabase.from("waste_types").insert({ ...payload, created_by: profile.id });
      if (error) throw error;
      setModalOpen(false); load();
    } catch (e) { setFormError("Couldn't save the waste type. Please try again."); }
    setSaving(false);
  }

  async function handleDelete(id) {
    const ok = await confirm({ title: "Delete waste type?", message: "This cannot be undone.", confirmLabel: "Delete" });
    if (!ok) return;
    try {
      const { error } = await supabase.from("waste_types").delete().eq("id", id);
      if (error && error.code === "23503") setError("This waste type can't be deleted — it's linked to existing batches.");
      else if (error) throw error;
      else load();
    } catch (e) { setError("Couldn't delete the waste type. Please try again."); }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-ink">Waste Types</h2>
          <p className="text-sm text-ink-soft">The plastics Hara Makers accepts and processes.</p>
        </div>
        <Button onClick={openAdd}>+ Add Waste Type</Button>
      </div>

      {error && <div className="mb-4 px-4 py-2 rounded-lg bg-red-50 text-red-600 text-sm">{error}</div>}

      {loading ? (
        <p className="text-ink-faint">Loading…</p>
      ) : types.length === 0 ? (
        <div className="text-center py-16 text-ink-faint">No waste types yet.</div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-ink-soft text-left">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th><th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Priority</th><th className="px-4 py-3 font-medium">Notes</th>
                <th className="px-4 py-3 font-medium">Logged by</th><th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {types.map((t) => (
                <tr key={t.id} className="border-t border-gray-100">
                  <td className="px-4 py-3 text-ink font-medium">{t.name}</td>
                  <td className="px-4 py-3 text-ink-soft capitalize">{t.category}</td>
                  <td className="px-4 py-3">{t.is_priority ? <span className="text-xs px-2 py-1 rounded-full bg-brand-light text-brand font-medium">Priority</span> : <span className="text-ink-faint">—</span>}</td>
                  <td className="px-4 py-3 text-ink-soft">{t.notes || "—"}</td>
                  <td className="px-4 py-3 text-ink-soft">{userMap[t.created_by] || "—"}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button onClick={() => openEdit(t)} className="text-brand hover:underline mr-4">Edit</button>
                    <button onClick={() => handleDelete(t.id)} className="text-red-500 hover:underline">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? "Edit Waste Type" : "Add Waste Type"}>
        <Input label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. LDPE, PP, PET" />
        <Input label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="plastic" />
        <label className="flex items-center gap-2 mb-4 text-sm text-ink-soft">
          <input type="checkbox" checked={form.is_priority} onChange={(e) => setForm({ ...form, is_priority: e.target.checked })} className="accent-brand" />
          Mark as a priority material
        </label>
        <Input label="Notes (optional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        {formError && <p className="text-sm text-red-500 mb-3">{formError}</p>}
        <div className="flex justify-end gap-2 mt-2">
          <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Saving…" : editingId ? "Save Changes" : "Add Waste Type"}</Button>
        </div>
      </Modal>
    </div>
  );
}