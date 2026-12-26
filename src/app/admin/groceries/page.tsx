"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { btnDanger, btnGhost, btnPrimary, Card, Field, inputCls, Notice } from "@/components/admin/ui";
import type { GroceryProduct } from "@/types/db";

const EMPTY = { name: "", name_ne: "", category: "", category_ne: "", unit: "", price: "", description: "", image_url: "" };

/** Grocery products (migration 0030): photo, unit, price and category, shown on /groceries. */
export default function AdminGroceriesPage() {
  const sb = createClient();
  const [rows, setRows] = useState<GroceryProduct[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await createClient().from("grocery_products").select("*").order("category").order("sort_order").order("name");
    if (error) {
      if (/does not exist|relation|Could not find the table/i.test(error.message)) setMissing(true);
      else setError(error.message);
      return;
    }
    setRows(data as GroceryProduct[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const price = Number(form.price);
    if (!form.name.trim()) return setError("Give the product a name.");
    if (!Number.isFinite(price) || price < 0) return setError("Enter the price as a number.");
    const row = {
      name: form.name.trim(),
      name_ne: form.name_ne.trim() || null,
      category: form.category.trim() || null,
      category_ne: form.category_ne.trim() || null,
      unit: form.unit.trim() || null,
      price_npr: price,
      description: form.description.trim() || null,
      image_url: form.image_url.trim() || null,
    };
    const res = editing
      ? await sb.from("grocery_products").update(row).eq("id", editing)
      : await sb.from("grocery_products").insert({ ...row, sort_order: rows.length + 1 });
    if (res.error) return setError(res.error.message);
    setEditing(null); setForm(EMPTY); load();
  }

  async function toggle(p: GroceryProduct) {
    const { error } = await sb.from("grocery_products").update({ is_available: !p.is_available }).eq("id", p.id);
    if (error) setError(error.message); else load();
  }

  async function remove(p: GroceryProduct) {
    if (!confirm(`Delete "${p.name}"?`)) return;
    const { error } = await sb.from("grocery_products").delete().eq("id", p.id);
    if (error) setError(error.message); else load();
  }

  if (missing) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-extrabold text-brand-blue">Groceries</h1>
        <Card><p className="text-sm text-slate-700">The grocery products table is not in the database yet. Run <b>supabase/migrations/0030_send_love_groceries_charges.sql</b> in the Supabase SQL Editor, then reload this page.</p></Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold text-brand-blue">Groceries</h1>
      <Notice error={error} />
      <Card>
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-3">
          <h2 className="font-bold sm:col-span-3">{editing ? "Edit product" : "Add product"}</h2>
          <Field label="Name"><input className={inputCls} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Nepali name"><input className={inputCls} value={form.name_ne} onChange={(e) => setForm({ ...form, name_ne: e.target.value })} /></Field>
          <Field label="Unit"><input className={inputCls} value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="kg, packet, litre" /></Field>
          <Field label="Category"><input className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Vegetables" /></Field>
          <Field label="Category in Nepali"><input className={inputCls} value={form.category_ne} onChange={(e) => setForm({ ...form, category_ne: e.target.value })} /></Field>
          <Field label="Price, Rs."><input className={inputCls} required inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></Field>
          <Field label="Photo address (optional)"><input className={inputCls} value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="/images/grocery/tomato.webp" /></Field>
          <Field label="Note (optional)"><input className={inputCls} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <div className="flex gap-2 sm:col-span-3">
            <button className={btnPrimary}>{editing ? "Save" : "Add product"}</button>
            {editing && <button type="button" className={btnGhost} onClick={() => { setEditing(null); setForm(EMPTY); }}>Cancel</button>}
          </div>
        </form>
      </Card>

      {rows.length === 0 && <p className="text-slate-500">No grocery products yet. Add the first one above.</p>}
      {rows.map((p) => (
        <Card key={p.id} className={p.is_available ? "" : "opacity-60"}>
          <p className="font-semibold">
            {p.name} {p.name_ne && <span className="font-normal text-slate-500">· {p.name_ne}</span>}
            {p.unit && <span className="font-normal text-slate-500"> · {p.unit}</span>}
            <b className="text-brand-blue"> · Rs. {Number(p.price_npr)}</b>
            {p.category && <span className="font-normal text-slate-500"> · {p.category}</span>}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className={btnGhost} onClick={() => toggle(p)}>{p.is_available ? "Hide" : "Show"}</button>
            <button className={btnGhost} onClick={() => { setEditing(p.id); setForm({ name: p.name, name_ne: p.name_ne ?? "", category: p.category ?? "", category_ne: p.category_ne ?? "", unit: p.unit ?? "", price: String(Number(p.price_npr)), description: p.description ?? "", image_url: p.image_url ?? "" }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</button>
            <button className={btnDanger} onClick={() => remove(p)}>Delete</button>
          </div>
        </Card>
      ))}
    </div>
  );
}
