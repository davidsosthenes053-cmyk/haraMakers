import { useState, useEffect } from "react";
import { supabase } from "../../supabaseClient";

export function useProduction() {
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [batches, setBatches] = useState([]);
  const [userMap, setUserMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    const [p, m, b, u] = await Promise.all([
      supabase.from("products").select("*").order("created_at", { ascending: false }),
      supabase.from("stock_movements").select("*"),
      supabase.from("batches").select("id, batch_code, status"),
      supabase.from("app_users").select("id, full_name"),
    ]);
    if (p.error) setError(p.error.message);
    else setProducts(p.data);
    if (m.data) setMovements(m.data);
    if (b.data) setBatches(b.data);
    if (u.data) setUserMap(Object.fromEntries(u.data.map((x) => [x.id, x.full_name])));
    setLoading(false);
  }

  // Uploads an image file to storage, returns its public URL (or throws).
  async function uploadPhoto(file) {
    const ext = file.name.split(".").pop();
    const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error: upErr } = await supabase.storage.from("product-photos").upload(path, file);
    if (upErr) throw upErr;
    const { data } = supabase.storage.from("product-photos").getPublicUrl(path);
    return data.publicUrl;
  }

  async function recordProduction(form, userId) {
    const { data: product, error: pErr } = await supabase
      .from("products")
      .insert({
        batch_id: form.batch_id,
        product_name: form.product_name.trim(),
        weight_used_kg: Number(form.weight_used_kg),
        quantity_made: Number(form.quantity_made),
        production_date: form.production_date,
        photo_url: form.photo_url || null,
        created_by: userId,
      })
      .select()
      .single();
    if (pErr) return pErr;

    const { error: mErr } = await supabase.from("stock_movements").insert({
      product_id: product.id,
      movement_type: "production",
      quantity: Number(form.quantity_made),
      movement_date: form.production_date,
      created_by: userId,
    });
    if (!mErr) await loadAll();
    return mErr;
  }

  async function recordAdjustment(productId, quantity, reason, userId) {
    const { error } = await supabase.from("stock_movements").insert({
      product_id: productId,
      movement_type: "adjustment",
      quantity: Number(quantity),
      reason: reason.trim() || null,
      created_by: userId,
    });
    if (!error) await loadAll();
    return error;
  }

  return { products, movements, batches, userMap, loading, error, uploadPhoto, recordProduction, recordAdjustment, reload: loadAll };
}