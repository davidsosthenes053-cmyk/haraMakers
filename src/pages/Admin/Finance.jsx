import { useState } from "react";
import { useFinance, totalExpenses, totalRevenue, revenueOverTime, expensesOverTime } from "./usefinance";
import Button from "../../components/Button";
import Input from "../../components/Input";
import Modal from "../../components/Modal";
import Card from "../../components/Card";
import BarList from "../../components/BarList";
import Select from "../../components/Select";
import { useConfirm } from "../../components/ConfirmDialog";

const EXPENSE_CATS = [
  { value: "materials", label: "Materials" }, { value: "labour", label: "Labour" },
  { value: "transport", label: "Transport" }, { value: "other", label: "Other" },
];
const BUYER_TYPES = [
  { value: "company", label: "Company" }, { value: "public", label: "Public" }, { value: "government", label: "Government" },
];

export default function Finance({ profile }) {
  const f = useFinance();
  const confirm = useConfirm();
  const isAdmin = profile?.role === "administrator";
  const [tab, setTab] = useState("expenses");

  const [expModal, setExpModal] = useState(false);
  const [expEditId, setExpEditId] = useState(null);
  const [expForm, setExpForm] = useState({ product_id: "", category: "materials", amount: "", expense_date: new Date().toISOString().slice(0, 10), note: "" });
  const [expErr, setExpErr] = useState("");

  const [saleModal, setSaleModal] = useState(false);
  const [saleEditId, setSaleEditId] = useState(null);
  const [saleForm, setSaleForm] = useState({ product_id: "", quantity_sold: "", total_amount: "", buyer_type: "public", buyer_name: "", sale_date: new Date().toISOString().slice(0, 10) });
  const [saleErr, setSaleErr] = useState("");

  const productName = (id) => f.products.find((p) => p.id === id)?.product_name || "—";

  function openAddExp() {
    setExpEditId(null);
    setExpForm({ product_id: "", category: "materials", amount: "", expense_date: new Date().toISOString().slice(0, 10), note: "" });
    setExpErr(""); setExpModal(true);
  }
  function openEditExp(e) {
    setExpEditId(e.id);
    setExpForm({ product_id: e.product_id || "", category: e.category, amount: e.amount, expense_date: e.expense_date, note: e.note || "" });
    setExpErr(""); setExpModal(true);
  }
  async function saveExp() {
    if (!expForm.product_id) return setExpErr("Choose the product this cost belongs to.");
    if (expForm.amount === "" || Number(expForm.amount) < 0) return setExpErr("Enter a valid amount.");
    try {
      const err = expEditId ? await f.editExpense(expEditId, expForm) : await f.addExpense(expForm, profile.id);
      if (err) throw err;
      setExpModal(false);
    } catch (e) { setExpErr("Couldn't save the expense. Please try again."); }
  }
  async function delExp(id) {
    const ok = await confirm({ title: "Delete expense?", message: "This cannot be undone.", confirmLabel: "Delete" });
    if (!ok) return;
    await f.deleteExpense(id);
  }

  function openAddSale() {
    setSaleEditId(null);
    setSaleForm({ product_id: "", quantity_sold: "", total_amount: "", buyer_type: "public", buyer_name: "", sale_date: new Date().toISOString().slice(0, 10) });
    setSaleErr(""); setSaleModal(true);
  }
  function openEditSale(s) {
    setSaleEditId(s.id);
    setSaleForm({ product_id: s.product_id, quantity_sold: s.quantity_sold, total_amount: s.unit_price, buyer_type: s.buyer_type || "public", buyer_name: s.buyer_name || "", sale_date: s.sale_date });
    setSaleErr(""); setSaleModal(true);
  }
  async function saveSale() {
    if (!saleForm.product_id) return setSaleErr("Choose a product.");
    if (saleForm.total_amount === "" || Number(saleForm.total_amount) < 0) return setSaleErr("Enter the total amount.");
    try {
      if (saleEditId) {
        const err = await f.editSale(saleEditId, saleForm);
        if (err) throw err;
        setSaleModal(false); return;
      }
      if (saleForm.quantity_sold === "" || Number(saleForm.quantity_sold) <= 0) return setSaleErr("Enter quantity sold.");
      const err = await f.addSale(saleForm, profile.id);
      if (err) throw err;
      setSaleModal(false);
    } catch (e) { setSaleErr("Couldn't save the sale. Please try again."); }
  }
  async function delSale(s) {
    const ok = await confirm({ title: "Delete sale?", message: "Stock will be restored to inventory.", confirmLabel: "Delete" });
    if (!ok) return;
    await f.deleteSale(s);
  }

  if (f.loading) return <p className="text-ink-faint py-8">Loading…</p>;

  const tabs = [
    { key: "expenses", label: "Expenses" },
    { key: "sales", label: "Sales" },
    ...(isAdmin ? [{ key: "reports", label: "Reports" }] : []),
  ];

  const rev = totalRevenue(f.sales);
  const exp = totalExpenses(f.expenses);

  return (
    <div>
      <h1 className="text-xl font-semibold text-ink mb-1">Finance</h1>
      <p className="text-ink-soft mb-6">Expenses per product, sales, and money reports.</p>

      <div className="flex gap-1 mb-6 border-b border-gray-100">
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition ${tab === t.key ? "border-brand text-brand" : "border-transparent text-ink-soft hover:text-ink"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {f.error && <div className="mb-4 px-4 py-2 rounded-lg bg-red-50 text-red-600 text-sm">Something went wrong loading finance data. Please refresh and try again.</div>}

      {tab === "expenses" && (
        <div>
          <div className="flex justify-end mb-4"><Button onClick={openAddExp}>+ Add Expense</Button></div>
          {f.expenses.length === 0 ? (
            <div className="text-center py-16 text-ink-faint">No expenses recorded.</div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-ink-soft text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium">Product</th><th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Amount</th><th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">By</th><th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {f.expenses.map((e) => (
                    <tr key={e.id} className="border-t border-gray-100">
                      <td className="px-4 py-3 text-ink font-medium">{productName(e.product_id)}</td>
                      <td className="px-4 py-3 text-ink-soft capitalize">{e.category}</td>
                      <td className="px-4 py-3 text-ink-soft">RM {Number(e.amount).toFixed(2)}</td>
                      <td className="px-4 py-3 text-ink-soft">{new Date(e.expense_date).toLocaleDateString()}</td>
                      <td className="px-4 py-3 text-ink-soft">{f.userMap[e.created_by] || "—"}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button onClick={() => openEditExp(e)} className="text-brand hover:underline mr-3">Edit</button>
                        <button onClick={() => delExp(e.id)} className="text-red-500 hover:underline">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "sales" && (
        <div>
          <div className="flex justify-end mb-4"><Button onClick={openAddSale}>+ Record Sale</Button></div>
          {f.sales.length === 0 ? (
            <div className="text-center py-16 text-ink-faint">No sales recorded.</div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-ink-soft text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium">Product</th><th className="px-4 py-3 font-medium">Qty Sold</th>
                    <th className="px-4 py-3 font-medium">Total Amount</th><th className="px-4 py-3 font-medium">Buyer</th>
                    <th className="px-4 py-3 font-medium">Date</th><th className="px-4 py-3 font-medium">By</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {f.sales.map((s) => (
                    <tr key={s.id} className="border-t border-gray-100">
                      <td className="px-4 py-3 text-ink font-medium">{productName(s.product_id)}</td>
                      <td className="px-4 py-3 text-ink-soft">{s.quantity_sold}</td>
                      <td className="px-4 py-3 text-ink-soft">RM {Number(s.unit_price).toFixed(2)}</td>
                      <td className="px-4 py-3 text-ink-soft capitalize">{s.buyer_type || "—"}{s.buyer_name ? ` · ${s.buyer_name}` : ""}</td>
                      <td className="px-4 py-3 text-ink-soft">{new Date(s.sale_date).toLocaleDateString()}</td>
                      <td className="px-4 py-3 text-ink-soft">{f.userMap[s.created_by] || "—"}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button onClick={() => openEditSale(s)} className="text-brand hover:underline mr-3">Edit</button>
                        <button onClick={() => delSale(s)} className="text-red-500 hover:underline">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "reports" && (
        <div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <Card><p className="text-sm text-ink-soft">Total revenue</p><p className="text-2xl font-semibold text-ink">RM {rev.toFixed(2)}</p></Card>
            <Card><p className="text-sm text-ink-soft">Total expenses</p><p className="text-2xl font-semibold text-ink">RM {exp.toFixed(2)}</p></Card>
            <Card><p className="text-sm text-ink-soft">Profit</p><p className={`text-2xl font-semibold ${rev - exp >= 0 ? "text-brand" : "text-red-500"}`}>RM {(rev - exp).toFixed(2)}</p></Card>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card><h3 className="text-sm font-semibold text-ink mb-4">Revenue over time</h3><BarList data={revenueOverTime(f.sales)} unit="RM" empty="No sales yet." /></Card>
            <Card><h3 className="text-sm font-semibold text-ink mb-4">Expenses over time</h3><BarList data={expensesOverTime(f.expenses)} unit="RM" empty="No expenses yet." /></Card>
          </div>
        </div>
      )}

      <Modal open={expModal} onClose={() => setExpModal(false)} title={expEditId ? "Edit Expense" : "Add Expense"}>
        <div className="mb-4">
          <label className="block text-sm font-medium text-ink-soft mb-1">Product</label>
          <Select value={expForm.product_id} onChange={(v) => setExpForm({ ...expForm, product_id: v })}
            placeholder="Select product…" options={f.products.map((p) => ({ value: p.id, label: p.product_name }))} />
        </div>
        <div className="mb-4">
          <label className="block text-sm font-medium text-ink-soft mb-1">Category</label>
          <Select value={expForm.category} onChange={(v) => setExpForm({ ...expForm, category: v })} options={EXPENSE_CATS} />
        </div>
        <Input label="Amount (RM)" type="number" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} />
        <Input label="Date" type="date" value={expForm.expense_date} onChange={(e) => setExpForm({ ...expForm, expense_date: e.target.value })} />
        <Input label="Note (optional)" value={expForm.note} onChange={(e) => setExpForm({ ...expForm, note: e.target.value })} />
        {expErr && <p className="text-sm text-red-500 mb-3">{expErr}</p>}
        <div className="flex justify-end gap-2 mt-2">
          <Button variant="secondary" onClick={() => setExpModal(false)}>Cancel</Button>
          <Button onClick={saveExp}>{expEditId ? "Save Changes" : "Add Expense"}</Button>
        </div>
      </Modal>

      <Modal open={saleModal} onClose={() => setSaleModal(false)} title={saleEditId ? "Edit Sale" : "Record Sale"}>
        <div className="mb-4">
          <label className="block text-sm font-medium text-ink-soft mb-1">Product</label>
          <Select value={saleForm.product_id} disabled={!!saleEditId} onChange={(v) => setSaleForm({ ...saleForm, product_id: v })}
            placeholder="Select product…" options={f.products.map((p) => ({ value: p.id, label: `${p.product_name} (${f.stockOf(p.id)} in stock)` }))} />
        </div>
        {!saleEditId && <Input label="Quantity Sold" type="number" value={saleForm.quantity_sold} onChange={(e) => setSaleForm({ ...saleForm, quantity_sold: e.target.value })} />}
        <Input label="Total Amount (RM)" type="number" value={saleForm.total_amount} onChange={(e) => setSaleForm({ ...saleForm, total_amount: e.target.value })} />
        <div className="mb-4">
          <label className="block text-sm font-medium text-ink-soft mb-1">Buyer Type</label>
          <Select value={saleForm.buyer_type} onChange={(v) => setSaleForm({ ...saleForm, buyer_type: v })} options={BUYER_TYPES} />
        </div>
        <Input label="Buyer Name (optional)" value={saleForm.buyer_name} onChange={(e) => setSaleForm({ ...saleForm, buyer_name: e.target.value })} placeholder="e.g. Nestlé Malaysia" />
        <Input label="Date" type="date" value={saleForm.sale_date} onChange={(e) => setSaleForm({ ...saleForm, sale_date: e.target.value })} />
        {saleErr && <p className="text-sm text-red-500 mb-3">{saleErr}</p>}
        <div className="flex justify-end gap-2 mt-2">
          <Button variant="secondary" onClick={() => setSaleModal(false)}>Cancel</Button>
          <Button onClick={saveSale}>{saleEditId ? "Save Changes" : "Record Sale"}</Button>
        </div>
      </Modal>
    </div>
  );
}