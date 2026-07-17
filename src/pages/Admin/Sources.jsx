import { useState, useEffect } from "react";
import { supabase } from "../../supabaseClient";
import Button from "../../components/Button";
import Input from "../../components/Input";
import Modal from "../../components/Modal";
import Select from "../../components/Select";
import { useConfirm } from "../../components/ConfirmDialog";

const EMPTY_FORM = { name: "", source_type: "company", contact_person: "", contact_number: "", notes: "" };

const TYPE_OPTIONS = [
  { value: "council", label: "Council" },
  { value: "company", label: "Company" },
  { value: "individual", label: "Individual" },
];

export default function Sources({ profile }) {
  const confirm = useConfirm();
  const [sources, setSources] = useState([]);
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
      const { data, error } = await supabase.from("sources").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      setSources(data);
    } catch (e) { setError("Couldn't load sources. Please try again."); }
    setLoading(false);
  }
  async function loadUsers() {
    const { data } = await supabase.from("app_users").select("id, full_name");
    if (data) { const map = {}; data.forEach((u) => (map[u.id] = u.full_name)); setUserMap(map); }
  }

  function openAdd() { setEditingId(null); setForm(EMPTY_FORM); setFormError(""); setModalOpen(true); }
  function openEdit(s) {
    setEditingId(s.id);
    setForm({ name: s.name, source_type: s.source_type, contact_person: s.contact_person || "", contact_number: s.contact_number || "", notes: s.notes || "" });
    setFormError(""); setModalOpen(true);
  }

  async function handleSave() {
    if (!form.name.trim()) { setFormError("Name is required."); return; }
    setSaving(true); setFormError("");
    const payload = {
      name: form.name.trim(), source_type: form.source_type,
      contact_person: form.contact_person.trim() || null, contact_number: form.contact_number.trim() || null,
      notes: form.notes.trim() || null,
    };
    try {
      const { error } = editingId
        ? await supabase.from("sources").update(payload).eq("id", editingId)
        : await supabase.from("sources").insert({ ...payload, created_by: profile.id });
      if (error) throw error;
      setModalOpen(false); load();
    } catch (e) { setFormError("Couldn't save the source. Please try again."); }
    setSaving(false);
  }

  async function handleDelete(id) {
    const ok = await confirm({ title: "Delete source?", message: "This cannot be undone.", confirmLabel: "Delete" });
    if (!ok) return;
    try {
      const { error } = await supabase.from("sources").delete().eq("id", id);
      if (error && error.code === "23503") setError("This source can't be deleted — it's linked to existing batches.");
      else if (error) throw error;
      else load();
    } catch (e) { setError("Couldn't delete the source. Please try again."); }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-ink">Sources</h2>
          <p className="text-sm text-ink-soft">Where waste comes from — councils, companies, individuals.</p>
        </div>
        <Button onClick={openAdd}>+ Add Source</Button>
      </div>

      {error && <div className="mb-4 px-4 py-2 rounded-lg bg-red-50 text-red-600 text-sm">{error}</div>}

      {loading ? (
        <p className="text-ink-faint">Loading…</p>
      ) : sources.length === 0 ? (
        <div className="text-center py-16 text-ink-faint">No sources yet. Click "Add Source" to create the first one.</div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-ink-soft text-left">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th><th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Contact</th><th className="px-4 py-3 font-medium">Logged by</th>
                <th className="px-4 py-3 font-medium">Date</th><th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((s) => (
                <tr key={s.id} className="border-t border-gray-100">
                  <td className="px-4 py-3 text-ink font-medium">{s.name}</td>
                  <td className="px-4 py-3 text-ink-soft capitalize">{s.source_type}</td>
                  <td className="px-4 py-3 text-ink-soft">{s.contact_person || "—"}{s.contact_number ? ` · ${s.contact_number}` : ""}</td>
                  <td className="px-4 py-3 text-ink-soft">{userMap[s.created_by] || "—"}</td>
                  <td className="px-4 py-3 text-ink-soft">{new Date(s.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button onClick={() => openEdit(s)} className="text-brand hover:underline mr-4">Edit</button>
                    <button onClick={() => handleDelete(s.id)} className="text-red-500 hover:underline">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? "Edit Source" : "Add Source"}>
        <Input label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. MBPJ Council, Nestlé Malaysia" />
        <div className="mb-4">
          <label className="block text-sm font-medium text-ink-soft mb-1">Type</label>
          <Select value={form.source_type} onChange={(v) => setForm({ ...form, source_type: v })} options={TYPE_OPTIONS} />
        </div>
        <Input label="Contact Person (optional)" value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} />
        <Input label="Contact Number (optional)" value={form.contact_number} onChange={(e) => setForm({ ...form, contact_number: e.target.value })} />
        <Input label="Notes (optional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        {formError && <p className="text-sm text-red-500 mb-3">{formError}</p>}
        <div className="flex justify-end gap-2 mt-2">
          <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Saving…" : editingId ? "Save Changes" : "Add Source"}</Button>
        </div>
      </Modal>
    </div>
  );
}