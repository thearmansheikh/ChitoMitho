"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Card, Field, Notice, btnGhost, btnPrimary, inputCls } from "@/components/admin/ui";
import { formatNPR } from "@/lib/format";
import { newOrderId, newOrderRef } from "@/lib/orderRef";
import { normalizeNepalPhone } from "@/lib/phone";
import type { Area, OrderType } from "@/types/db";

const TYPES: OrderType[] = ["food", "grocery", "liquor", "gifts", "parcel", "anything"];
const TYPE_TEXT: Record<OrderType, string> = { food: "Food", grocery: "Grocery", liquor: "Liquor", gifts: "Gift", parcel: "Parcel", anything: "Anything" };

interface Line { name: string; qty: string; price: string; shop: string }
const EMPTY_LINE: Line = { name: "", qty: "1", price: "", shop: "" };

/**
 * An order that arrived by phone or on WhatsApp directly rather than through the website, added by
 * hand so the day's book is complete. It is saved as source = "manual".
 */
export default function NewOrderPage() {
  const router = useRouter();
  const [areas, setAreas] = useState<Area[]>([]);
  const [type, setType] = useState<OrderType>("food");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState("");
  const [address, setAddress] = useState("");
  const [payment, setPayment] = useState<"cod" | "qr">("cod");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<Line[]>([{ ...EMPTY_LINE }]);
  const [charge, setCharge] = useState("");
  const [internal, setInternal] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    createClient().from("areas").select("id, name, area_group").order("name").then(({ data }) => setAreas((data as Area[]) ?? []));
  }, []);

  const priced = useMemo(
    () => lines.map((l) => ({ ...l, qtyN: Number(l.qty) || 0, priceN: Number(l.price) || 0 })).filter((l) => l.name.trim() && l.qtyN > 0),
    [lines],
  );
  const subtotal = Math.round(priced.reduce((n, l) => n + l.qtyN * l.priceN, 0) * 100) / 100;

  const setLine = (i: number, key: keyof Line, v: string) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, [key]: v } : l)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError("The customer's name is needed.");
    const p = normalizeNepalPhone(phone);
    if (!p.ok) return setError("That phone number does not look like a Nepal number (e.g. 98XXXXXXXX).");
    if (!area.trim()) return setError("Pick or type the area.");
    if (priced.length === 0 && !notes.trim() && type !== "parcel" && type !== "anything") return setError("Add at least one item, or write what the order is in the notes.");
    const chargeN = charge.trim() === "" ? null : Number(charge);
    if (chargeN !== null && (!Number.isFinite(chargeN) || chargeN < 0)) return setError("The delivery charge has to be a number, 0 or more.");

    const matched = areas.find((a) => a.name.toLowerCase() === area.trim().toLowerCase());
    const now = new Date();
    setBusy(true);
    const { data, error: err } = await createClient()
      .from("orders")
      .insert({
        id: newOrderId(),
        ref: newOrderRef(now),
        order_type: type,
        status: "new",
        customer_name: name.trim(),
        customer_phone: p.e164,
        area: area.trim(),
        area_id: matched?.id ?? null,
        area_group: matched?.area_group ?? null,
        address: address.trim() || null,
        notes: notes.trim() || null,
        payment,
        items: priced.map((l) => ({ id: newOrderId(), name: l.name.trim(), qty: Math.min(50, Math.floor(l.qtyN)), unit_price: l.priceN, ...(l.shop.trim() ? { shop: l.shop.trim() } : {}) })),
        items_subtotal: subtotal,
        delivery_charge: chargeN,
        language: "en",
        source: "manual",
        device: null,
        visitor_id: null,
        internal_note: internal.trim() || null,
      })
      .select("id")
      .single();
    setBusy(false);
    if (err) return setError(err.message);
    router.push(`/admin/orders/${(data as { id: string }).id}`);
  }

  return (
    <form onSubmit={submit} className="space-y-3 pb-10">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold text-brand-blue">New order</h1>
        <Link href="/admin/orders" className="inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-blue">← Orders</Link>
      </div>
      <p className="text-sm text-slate-600">For an order that came by phone or straight on WhatsApp. It is saved as added by hand.</p>
      <Notice error={error} />

      <Card className="space-y-3">
        <Field label="Type">
          <select className={inputCls} value={type} onChange={(e) => setType(e.target.value as OrderType)}>
            {TYPES.map((t) => <option key={t} value={t}>{TYPE_TEXT[t]}</option>)}
          </select>
        </Field>
        <Field label="Customer name *">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </Field>
        <Field label="Phone *">
          <input className={inputCls} type="tel" inputMode="numeric" placeholder="98XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <Field label="Area *">
          <input className={inputCls} list="area-list" autoComplete="off" placeholder="Dharan – Bhanu Chowk" value={area} onChange={(e) => setArea(e.target.value)} />
          <datalist id="area-list">
            {areas.map((a) => <option key={a.id} value={a.name} />)}
          </datalist>
        </Field>
        <Field label="Address (tole, house, landmark)">
          <input className={inputCls} value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="off" />
        </Field>
        <Field label="Payment">
          <select className={inputCls} value={payment} onChange={(e) => setPayment(e.target.value as "cod" | "qr")}>
            <option value="cod">Cash at the door</option>
            <option value="qr">QR at the door</option>
          </select>
        </Field>
      </Card>

      <Card className="space-y-2">
        <h2 className="font-bold">Items</h2>
        {lines.map((l, i) => (
          <div key={i} className="grid grid-cols-[1fr_68px_84px_44px] gap-2">
            <input className={inputCls} placeholder="Item" aria-label={`Item ${i + 1}`} value={l.name} onChange={(e) => setLine(i, "name", e.target.value)} />
            <input className={inputCls} inputMode="numeric" placeholder="Qty" aria-label={`Quantity ${i + 1}`} value={l.qty} onChange={(e) => setLine(i, "qty", e.target.value.replace(/\D/g, ""))} />
            <input className={inputCls} inputMode="numeric" placeholder="Rs." aria-label={`Price ${i + 1}`} value={l.price} onChange={(e) => setLine(i, "price", e.target.value.replace(/[^\d.]/g, ""))} />
            <button type="button" aria-label={`Remove item ${i + 1}`} onClick={() => setLines((ls) => ls.filter((_, k) => k !== i))} className="min-h-[44px] rounded-lg border border-slate-300 text-lg text-slate-500">×</button>
          </div>
        ))}
        <button type="button" onClick={() => setLines((ls) => [...ls, { ...EMPTY_LINE }])} className={`${btnGhost} w-full`}>+ Add another item</button>
        <p className="pt-1 text-right text-sm">Subtotal: <b>{formatNPR(subtotal)}</b></p>
      </Card>

      <Card className="space-y-3">
        <Field label="Delivery charge (Rs.)">
          <input className={inputCls} inputMode="numeric" value={charge} onChange={(e) => setCharge(e.target.value.replace(/[^\d.]/g, ""))} placeholder="Leave empty if not agreed yet" />
        </Field>
        <p className="text-right">Total: <b className="text-brand-blue">{formatNPR(subtotal + (Number(charge) || 0))}</b></p>
        <Field label="What the order is / customer note">
          <textarea className={`${inputCls} min-h-[80px]`} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <Field label="Internal note (team only)">
          <textarea className={`${inputCls} min-h-[60px]`} value={internal} onChange={(e) => setInternal(e.target.value)} />
        </Field>
      </Card>

      <button type="submit" disabled={busy} className={`${btnPrimary} w-full min-h-[52px] text-base`}>{busy ? "Saving…" : "Save order"}</button>
    </form>
  );
}
