import { useState, useEffect } from "react";
import { supabase } from "../../supabaseClient";

export const PHASES = [
  "Collection & Assessment",
  "Responsible Processing",
  "Upcycling & Production",
  "Delivery & Reporting",
  "Completed",
];

export function useProductionFlow() {
  const [batches, setBatches] = useState([]);
  const [sources, setSources] = useState([]);
  const [types, setTypes] = useState([]);
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [sales, setSales] = useState([]);
  const [history, setHistory] = useState([]);
  const [userMap, setUserMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    setLoading(true);
    const [b, s, t, p, m, sa, h, u] = await Promise.all([
      supabase.from("batches").select("*").order("intake_date", { ascending: false }),
      supabase.from("sources").select("id, name"),
      supabase.from("waste_types").select("id, name"),
      supabase.from("products").select("*"),
      supabase.from("stock_movements").select("*"),
      supabase.from("sales").select("id, product_id"),
      supabase.from("phase_history").select("*").order("moved_at"),
      supabase.from("app_users").select("id, full_name"),
    ]);
    if (b.error) setError(b.error.message); else setBatches(b.data);
    if (s.data) setSources(s.data);
    if (t.data) setTypes(t.data);
    if (p.data) setProducts(p.data);
    if (m.data) setMovements(m.data);
    if (sa.data) setSales(sa.data);
    if (h.data) setHistory(h.data);
    if (u.data) setUserMap(Object.fromEntries(u.data.map((x) => [x.id, x.full_name])));
    setLoading(false);
  }

  async function advancePhase(batch, userId) {
    const idx = PHASES.indexOf(batch.production_phase);
    if (idx >= PHASES.length - 1) return null;
    const next = PHASES[idx + 1];
    const { error: e1 } = await supabase.from("batches").update({ production_phase: next }).eq("id", batch.id);
    if (e1) return e1;
    const { error: e2 } = await supabase.from("phase_history").insert({ batch_id: batch.id, phase: next, moved_by: userId });
    if (!e2) await loadAll();
    return e2;
  }

  async function stepBackPhase(batch, userId) {
    const idx = PHASES.indexOf(batch.production_phase);
    if (idx <= 0) return null;
    const prev = PHASES[idx - 1];
    const { error: e1 } = await supabase.from("batches").update({ production_phase: prev }).eq("id", batch.id);
    if (e1) return e1;
    const { error: e2 } = await supabase.from("phase_history").insert({ batch_id: batch.id, phase: prev, moved_by: userId });
    if (!e2) await loadAll();
    return e2;
  }

  async function finalizeBatch(batch) {
    const { error } = await supabase.from("batches").update({ finalized_at: new Date().toISOString() }).eq("id", batch.id);
    if (!error) await loadAll();
    return error;
  }

  async function reopenBatch(batch) {
    const { error } = await supabase.from("batches").update({ finalized_at: null }).eq("id", batch.id);
    if (!error) await loadAll();
    return error;
  }

  // Counts exactly what a batch delete will destroy — used for the warning dialog.
  function deleteImpact(batch) {
    const prodIds = products.filter((p) => p.batch_id === batch.id).map((p) => p.id);
    const prodIdSet = new Set(prodIds);
    const stockCount = movements.filter((m) => prodIdSet.has(m.product_id)).length;
    const salesCount = sales.filter((s) => prodIdSet.has(s.product_id)).length;
    return { products: prodIds.length, stock: stockCount, sales: salesCount };
  }

  async function deleteBatch(batch) {
    const prodIds = products.filter((p) => p.batch_id === batch.id).map((p) => p.id);
    if (prodIds.length) {
      // sales first (they reference products)
      const { error: saErr } = await supabase.from("sales").delete().in("product_id", prodIds);
      if (saErr) return saErr;
      const { error: mErr } = await supabase.from("stock_movements").delete().in("product_id", prodIds);
      if (mErr) return mErr;
      const { error: pErr } = await supabase.from("products").delete().eq("batch_id", batch.id);
      if (pErr) return pErr;
    }
    const { error: hErr } = await supabase.from("phase_history").delete().eq("batch_id", batch.id);
    if (hErr) return hErr;
    const { error: bErr } = await supabase.from("batches").delete().eq("id", batch.id);
    if (!bErr) await loadAll();
    return bErr;
  }

  async function addProduct(form, userId) {
    const { data: product, error: pErr } = await supabase.from("products").insert({
      batch_id: form.batch_id,
      product_name: form.product_name.trim(),
      weight_used_kg: Number(form.weight_used_kg),
      quantity_made: Number(form.quantity_made),
      production_date: new Date().toISOString().slice(0, 10),
      photo_url: form.photo_url || null,
      created_by: userId,
    }).select().single();
    if (pErr) return pErr;
    const { error: mErr } = await supabase.from("stock_movements").insert({
      product_id: product.id, movement_type: "production",
      quantity: Number(form.quantity_made), created_by: userId,
    });
    if (!mErr) await loadAll();
    return mErr;
  }

  async function uploadPhoto(file) {
    const ext = file.name.split(".").pop();
    const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage.from("product-photos").upload(path, file);
    if (error) throw error;
    return supabase.storage.from("product-photos").getPublicUrl(path).data.publicUrl;
  }

  return {
    batches, sources, types, products, movements, sales, history, userMap, loading, error,
    advancePhase, stepBackPhase, finalizeBatch, reopenBatch, deleteBatch, deleteImpact,
    addProduct, uploadPhoto, reload: loadAll,
  };
}

export function stockFor(productId, movements) {
  return movements.filter((m) => m.product_id === productId).reduce((s, m) => s + Number(m.quantity || 0), 0);
}

export function runningDays(batch) {
  const end = batch.finalized_at ? new Date(batch.finalized_at) : new Date();
  return Math.max(0, Math.floor((end - new Date(batch.intake_date)) / 86400000));
}