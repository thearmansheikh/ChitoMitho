"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import OrderStatusBadge from "@/components/admin/OrderStatusBadge";
import { Card, Field, Notice, btnDanger, btnGhost, btnPrimary, inputCls } from "@/components/admin/ui";
import { formatNPR } from "@/lib/format";
import { TYPE_LABEL, customerWhatsApp, displayPhone, nptDateTime, orderTotal, timeAgo } from "@/lib/ordersAdmin";
import type { Order, OrderStatus } from "@/types/db";

const PAYMENT_LABEL: Record<string, string> = { cod: "Cash at the door", qr: "QR at the door" };

/** The next step for each status, and what can be done from it. */
const NEXT: Record<OrderStatus, { to: OrderStatus; label: string }[]> = {
  new: [{ to: "confirmed", label: "Confirm order" }],
  confirmed: [{ to: "out_for_delivery", label: "Out for delivery" }],
  out_for_delivery: [{ to: "delivered", label: "Delivered" }],
  delivered: [],
  cancelled: [],
};

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [charge, setCharge] = useState("");
  const [note, setNote] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const filledFor = useRef<string | null>(null);

  useEffect(() => {
    if (!id) return;
    const sb = createClient();
    sb.from("orders").select("*").eq("id", id).maybeSingle().then(({ data, error: err }) => {
      if (err) setError(err.message);
      else if (!data) setMissing(true);
      else setOrder(data as Order);
      setLoading(false);
    });
  }, [id]);

  // The other partner's phone may change this order while it is open here.
  useEffect(() => {
    if (!id) return;
    const sb = createClient();
    const channel = sb
      .channel(`order-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${id}` }, (payload) => {
        setOrder(payload.new as Order);
      })
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [id]);

  // Fill the editable boxes once per order, never while a partner is typing in them.
  useEffect(() => {
    if (!order || filledFor.current === order.id) return;
    filledFor.current = order.id;
    setCharge(order.delivery_charge === null || order.delivery_charge === undefined ? "" : String(order.delivery_charge));
    setNote(order.internal_note ?? "");
  }, [order]);

  async function patch(values: Partial<Order>, says: string): Promise<boolean> {
    if (!order) return false;
    setBusy("save");
    setOk(null);
    setError(null);
    const { data, error: err } = await createClient().from("orders").update(values).eq("id", order.id).select("*").single();
    setBusy(null);
    if (err) {
      setError(err.message);
      return false;
    }
    setOrder(data as Order);
    setOk(says);
    return true;
  }

  async function setStatus(to: OrderStatus) {
    const label = to === "confirmed" ? "Confirmed" : to === "out_for_delivery" ? "Out for delivery" : "Delivered";
    const done = await patch({ status: to }, `Marked ${label.toLowerCase()}.`);
    if (done) setCancelling(false);
  }

  async function cancelOrder() {
    if (!order) return;
    const reason = cancelReason.trim();
    const merged = [order.internal_note?.trim(), `Cancelled${reason ? `: ${reason}` : ""}`].filter(Boolean).join("\n");
    const done = await patch({ status: "cancelled", internal_note: merged }, "Order cancelled.");
    if (done) {
      setNote(merged);
      setCancelling(false);
      setCancelReason("");
    }
  }

  async function saveCharge() {
    const raw = charge.trim();
    const v = raw === "" ? null : Number(raw);
    if (v !== null && (!Number.isFinite(v) || v < 0)) {
      setError("Delivery charge has to be a number, 0 or more.");
      return;
    }
    await patch({ delivery_charge: v }, v === null ? "Delivery charge cleared." : `Delivery charge saved: ${formatNPR(v)}.`);
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="h-8 w-40 animate-pulse rounded bg-slate-100" />
        <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
        <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
      </div>
    );
  }
  if (missing || !order) {
    return (
      <Card>
        <p className="font-semibold">This order does not exist (or the link is wrong).</p>
        <Link href="/admin/orders" className="mt-2 inline-flex min-h-[44px] items-center font-semibold text-brand-blue">← Back to orders</Link>
      </Card>
    );
  }

  const created = nptDateTime(order.created_at);
  const updated = nptDateTime(order.updated_at);
  const total = orderTotal(order);
  const steps = NEXT[order.status] ?? [];
  const canCancel = order.status !== "delivered" && order.status !== "cancelled";

  return (
    <div className="space-y-3 pb-8">
      <div className="flex items-center justify-between gap-2">
        <Link href="/admin/orders" className="inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-blue">← Orders</Link>
        <span className="text-xs text-slate-500">Last changed {timeAgo(order.updated_at)}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-extrabold text-brand-blue">{order.ref}</h1>
        <OrderStatusBadge status={order.status} />
        {order.source === "manual" && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">Added by hand</span>}
      </div>
      <p className="text-sm text-slate-600">
        {TYPE_LABEL[order.order_type] ?? order.order_type} · {created.date}, {created.time} ({timeAgo(order.created_at)}) · {order.language === "ne" ? "नेपाली" : "English"}
      </p>

      <Notice error={error} ok={ok} />

      {/* Customer */}
      <Card className="space-y-2">
        <h2 className="font-bold">Customer</h2>
        <p className="text-lg font-semibold">{order.customer_name}</p>
        <p className="text-slate-700">{displayPhone(order.customer_phone)}</p>
        <div className="flex gap-2">
          <a href={`tel:${order.customer_phone}`} className={`${btnGhost} flex-1 text-center`}>📞 Call</a>
          <a href={customerWhatsApp(order.customer_phone)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg bg-green-700 px-3 font-semibold text-white">💬 WhatsApp</a>
        </div>
        <dl className="mt-2 space-y-1 text-sm">
          <div className="flex gap-2"><dt className="w-20 flex-none text-slate-500">Area</dt><dd className="font-medium">{order.area}</dd></div>
          {order.address && <div className="flex gap-2"><dt className="w-20 flex-none text-slate-500">Address</dt><dd>{order.address}</dd></div>}
          {order.payment && <div className="flex gap-2"><dt className="w-20 flex-none text-slate-500">Payment</dt><dd>{PAYMENT_LABEL[order.payment] ?? order.payment}</dd></div>}
          {order.notes && <div className="flex gap-2"><dt className="w-20 flex-none text-slate-500">Note</dt><dd className="whitespace-pre-line">{order.notes}</dd></div>}
        </dl>
      </Card>

      {/* Status */}
      <Card className="space-y-2">
        <h2 className="font-bold">Status</h2>
        {steps.length === 0 && order.status !== "cancelled" && <p className="text-sm text-slate-600">This order is complete. Nothing left to do.</p>}
        {steps.length > 0 && (
          <div className="grid gap-2">
            {steps.map((s) => (
              <button key={s.to} type="button" disabled={busy === "save"} onClick={() => setStatus(s.to)} className={`${btnPrimary} w-full min-h-[52px] text-base`}>
                {busy === "save" ? "Saving…" : `✅ ${s.label}`}
              </button>
            ))}
          </div>
        )}
        {canCancel && !cancelling && (
          <button type="button" onClick={() => setCancelling(true)} className={`${btnDanger} w-full`}>Cancel this order</button>
        )}
        {canCancel && cancelling && (
          <div className="space-y-2 rounded-lg bg-red-50 p-3">
            <Field label="Why is it cancelled? (saved in the internal note)">
              <input className={inputCls} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Customer changed their mind, no pickup…" />
            </Field>
            <div className="flex gap-2">
              <button type="button" disabled={busy === "save"} onClick={cancelOrder} className={`${btnDanger} flex-1 bg-white`}>Yes, cancel</button>
              <button type="button" onClick={() => setCancelling(false)} className={`${btnGhost} flex-1`}>Keep it</button>
            </div>
          </div>
        )}
      </Card>

      {/* Items */}
      <Card className="space-y-2">
        <h2 className="font-bold">Order</h2>
        {order.items.length === 0 ? (
          <p className="text-sm text-slate-600">No priced items{order.order_type === "parcel" || order.order_type === "anything" ? " — see the note above." : "."}</p>
        ) : (
          <ul className="divide-y">
            {order.items.map((i, idx) => (
              <li key={`${i.id}-${idx}`} className="py-2">
                <div className="flex justify-between gap-2">
                  <span className="font-medium">
                    {i.qty}× {i.name}
                    {i.options?.length ? <span className="block text-sm font-normal text-slate-600">{i.options.join(", ")}</span> : null}
                    {i.note ? <span className="block text-sm font-normal text-slate-500">↳ {i.note}</span> : null}
                    {i.shop ? <span className="block text-xs text-slate-500">{i.shop}</span> : null}
                  </span>
                  <span className="whitespace-nowrap font-semibold">{formatNPR(i.qty * i.unit_price)}</span>
                </div>
                {i.price_checked === false && <p className="text-xs text-amber-800">Price not in the menu — as the customer sent it.</p>}
              </li>
            ))}
          </ul>
        )}
        <p className="flex justify-between border-t pt-2">
          <span className="text-slate-600">Items subtotal</span><b>{formatNPR(order.items_subtotal)}</b>
        </p>
        <div className="grid grid-cols-[1fr_auto] items-end gap-2">
          <Field label="Delivery charge (Rs.)">
            <input className={inputCls} inputMode="numeric" value={charge} onChange={(e) => setCharge(e.target.value.replace(/[^\d.]/g, ""))} placeholder="Agreed on WhatsApp" />
          </Field>
          <button type="button" disabled={busy === "save"} onClick={saveCharge} className={btnPrimary}>Save</button>
        </div>
        <p className="flex justify-between border-t pt-2 text-lg">
          <span className="font-bold">Total</span><b className="text-brand-blue">{formatNPR(total)}</b>
        </p>
      </Card>

      {/* Partners only */}
      <Card className="space-y-2">
        <h2 className="font-bold">Internal note <span className="text-sm font-normal text-slate-500">(only the team sees this)</span></h2>
        <textarea className={`${inputCls} min-h-[88px]`} value={note} onChange={(e) => setNote(e.target.value)} />
        <button
          type="button" disabled={busy === "save"} onClick={() => patch({ internal_note: note.trim() || null }, "Note saved.")}
          className={`${btnGhost} w-full`}
        >
          Save note
        </button>
        <dl className="space-y-1 pt-2 text-xs text-slate-500">
          {order.device && <div>Device: {order.device}</div>}
          {order.referrer && <div className="break-all">Came from: {order.referrer}</div>}
          <div>Last changed: {updated.date}, {updated.time}</div>
        </dl>
      </Card>
    </div>
  );
}
