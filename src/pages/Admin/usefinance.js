import { useState, useEffect } from "react";
import { supabase } from "../../supabaseClient";

export function useFinance() {
  const [expenses, setExpenses] = useState([]);
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [batches, setBatches] = useState([]);
  const [userMap, setUserMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    setLoading(true);
    const [e, s, p, m, b, u] = await Promise.all([
      supabase.from("expenses").select("*").order("expense_date", { ascending: false }),
      supabase.from("sales").select("*").order("sale_date", { ascending: false }),
      supabase.from("products").select("*"),
      supabase.from("stock_movements").select("*"),
      supabase.from("batches").select("id, batch_code"),
      supabase.from("app_users").select("id, full_name"),
    ]);
    if (e.error) setError(e.error.message); else setExpenses(e.data);
    if (s.data) setSales(s.data);
    if (p.data) setProducts(p.data);
    if (m.data) setMovements(m.data);
    if (b.data) setBatches(b.data);
    if (u.data) setUserMap(Object.fromEntries(u.data.map((x) => [x.id, x.full_name])));
    setLoading(false);
  }

  function stockOf(productId) {
    return movements.filter((m) => m.product_id === productId).reduce((s, m) => s + Number(m.quantity || 0), 0);
  }

  async function addExpense(form, userId) {
    const { error } = await supabase.from("expenses").insert({
      product_id: form.product_id,
      category: form.category,
      amount: Number(form.amount),
      expense_date: form.expense_date,
      note: form.note?.trim() || null,
      created_by: userId,
    });
    if (!error) await loadAll();
    return error;
  }

  async function editExpense(id, form) {
    const { error } = await supabase.from("expenses").update({
      product_id: form.product_id,
      category: form.category,
      amount: Number(form.amount),
      expense_date: form.expense_date,
      note: form.note?.trim() || null,
    }).eq("id", id);
    if (!error) await loadAll();
    return error;
  }

  async function deleteExpense(id) {
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (!error) await loadAll();
    return error;
  }

  async function addSale(form, userId) {
    const qty = Number(form.quantity_sold);
    const available = stockOf(form.product_id);
    if (qty > available) return { message: `Only ${available} in stock — cannot sell ${qty}.` };

    const { data: sale, error: sErr } = await supabase.from("sales").insert({
      product_id: form.product_id,
      quantity_sold: qty,
      unit_price: Number(form.total_amount),   // stores TOTAL amount for the sale
      buyer_type: form.buyer_type,
      buyer_name: form.buyer_name?.trim() || null,
      sale_date: form.sale_date,
      created_by: userId,
    }).select().single();
    if (sErr) return sErr;

    const { error: mErr } = await supabase.from("stock_movements").insert({
      product_id: form.product_id,
      movement_type: "sale",
      quantity: -qty,
      reason: `Sale of ${qty}`,
      created_by: userId,
    });
    if (!mErr) await loadAll();
    return mErr;
  }

  async function editSale(id, form) {
    const { error } = await supabase.from("sales").update({
      unit_price: Number(form.total_amount),
      buyer_type: form.buyer_type,
      buyer_name: form.buyer_name?.trim() || null,
      sale_date: form.sale_date,
    }).eq("id", id);
    if (!error) await loadAll();
    return error;
  }

  async function deleteSale(sale) {
    const { error: e1 } = await supabase.from("sales").delete().eq("id", sale.id);
    if (e1) return e1;
    await supabase.from("stock_movements")
      .delete()
      .eq("product_id", sale.product_id)
      .eq("movement_type", "sale")
      .eq("quantity", -Number(sale.quantity_sold));
    await loadAll();
    return null;
  }

  return {
    expenses, sales, products, movements, batches, userMap, loading, error,
    stockOf, addExpense, editExpense, deleteExpense, addSale, editSale, deleteSale, reload: loadAll,
  };
}

export function totalExpenses(expenses) {
  return expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
}
export function totalRevenue(sales) {
  return sales.reduce((s, x) => s + Number(x.unit_price || 0), 0);
}
export function revenueOverTime(sales) {
  const acc = {};
  sales.forEach((x) => {
    const m = (x.sale_date || "").slice(0, 7);
    if (!m) return;
    acc[m] = (acc[m] || 0) + Number(x.unit_price || 0);
  });
  return Object.entries(acc).map(([name, value]) => ({ name, value })).sort((a, b) => a.name.localeCompare(b.name));
}
export function expensesOverTime(expenses) {
  const acc = {};
  expenses.forEach((e) => {
    const m = (e.expense_date || "").slice(0, 7);
    if (!m) return;
    acc[m] = (acc[m] || 0) + Number(e.amount || 0);
  });
  return Object.entries(acc).map(([name, value]) => ({ name, value })).sort((a, b) => a.name.localeCompare(b.name));
}