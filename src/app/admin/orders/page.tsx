"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Card, Notice, btnGhost, inputCls } from "@/components/admin/ui";
import OrderStatusBadge from "@/components/admin/OrderStatusBadge";
import { formatNPR } from "@/lib/format";
import { TYPE_LABEL, boundaries, itemCount, matchesSearch, nptDateTime, orderTotal, ordersCsv, timeAgo } from "@/lib/ordersAdmin";
import type { Order } from "@/types/db";

const TABS = [
  { key: "today", label: "Today" },
  { key: "new", label: "New" },
  { key: "progress", label: "In progress" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
] as const;
type Tab = (typeof TABS)[number]["key"];

/** The most recent orders are loaded; older ones are one CSV export away, not a scroll away. */
const FETCH_LIMIT = 1000;

/** A soft two-note chime for a new order, made in the browser so there is no sound file to load. */
function chime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [880, 1175].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = hz;
      osc.type = "sine";
      const t = ctx.currentTime + i * 0.16;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
    setTimeout(() => void ctx.close().catch(() => {}), 900);
  } catch {
    /* a blocked or missing audio device must not stop the order appearing */
  }
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("today");
  const [q, setQ] = useState("");
  const [area, setArea] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [arrived, setArrived] = useState(0);
  const [sound, setSound] = useState(true);
  const soundRef = useRef(true);
  soundRef.current = sound;
  const b = useMemo(() => boundaries(), []);

  const load = useCallback(async () => {
    const sb = createClient();
    const { data, error: err } = await sb.from("orders").select("*").order("created_at", { ascending: false }).limit(FETCH_LIMIT);
    if (err) setError(err.message);
    else {
      setError(null);
      setOrders((data as Order[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Live: a new order appears at the top the moment it is saved; a change made on the other partner's
  // phone (status, delivery charge) shows here without a refresh.
  useEffect(() => {
    const sb = createClient();
    const channel = sb
      .channel("admin-orders-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders" }, (payload) => {
        const row = payload.new as Order;
        setOrders((prev) => (prev.some((o) => o.id === row.id) ? prev : [row, ...prev]));
        setArrived((n) => n + 1);
        if (soundRef.current) chime();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders" }, (payload) => {
        const row = payload.new as Order;
        setOrders((prev) => prev.map((o) => (o.id === row.id ? row : o)));
      })
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, []);

  const areas = useMemo(() => [...new Set(orders.map((o) => o.area))].sort((a, z) => a.localeCompare(z)), [orders]);

  const filtered = useMemo(() => {
    const fromT = from ? new Date(`${from}T00:00:00+05:45`).getTime() : null;
    const toT = to ? new Date(`${to}T23:59:59.999+05:45`).getTime() : null;
    return orders.filter((o) => {
      const t = new Date(o.created_at).getTime();
      if (fromT !== null && t < fromT) return false;
      if (toT !== null && t > toT) return false;
      if (area && o.area !== area) return false;
      if (!matchesSearch(o, q)) return false;
      switch (tab) {
        case "today": return t >= b.today.getTime();
        case "new": return o.status === "new";
        case "progress": return o.status === "confirmed" || o.status === "out_for_delivery";
        case "delivered": return o.status === "delivered";
        case "cancelled": return o.status === "cancelled";
        default: return true;
      }
    });
  }, [orders, tab, q, area, from, to, b]);

  const totalValue = filtered.reduce((n, o) => n + orderTotal(o), 0);

  const exportCsv = () => {
    const csv = ordersCsv(filtered);
    // The leading BOM lets Excel read the file as UTF-8 (Nepali names stay intact).
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `chitto-mitho-orders-${tab}-${stamp}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const newCount = orders.filter((o) => o.status === "new").length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold text-brand-blue">Orders</h1>
        <div className="flex gap-2">
          <button type="button" onClick={() => setSound((s) => !s)} aria-pressed={sound} className={`${btnGhost} text-sm`}>
            {sound ? "🔔 Sound on" : "🔕 Sound off"}
          </button>
          <Link href="/admin/orders/new" className="inline-flex min-h-[44px] items-center rounded-lg bg-brand-blue px-4 text-sm font-semibold text-white">
            + New order
          </Link>
        </div>
      </div>

      <Notice error={error} />
      {arrived > 0 && (
        <button type="button" onClick={() => setArrived(0)} className="flex w-full items-center justify-between rounded-lg bg-emerald-50 p-3 text-left text-sm font-semibold text-emerald-900 ring-1 ring-emerald-200">
          <span>{arrived === 1 ? "1 new order just came in — it is at the top." : `${arrived} new orders just came in — they are at the top.`}</span>
          <span aria-hidden className="ml-2 text-lg">×</span>
        </button>
      )}

      <nav aria-label="Order filters" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {TABS.map((t) => (
          <button
            key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => setTab(t.key)}
            className={`min-h-[44px] flex-none rounded-full px-4 text-sm font-semibold ${tab === t.key ? "bg-brand-blue text-white" : "bg-slate-100 text-slate-700"}`}
          >
            {t.label}
            {t.key === "new" && newCount > 0 ? ` (${newCount})` : ""}
          </button>
        ))}
      </nav>

      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="sr-only">Search orders</span>
          <input className={inputCls} type="search" placeholder="Search ref, name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <label className="block">
          <span className="sr-only">Area</span>
          <select className={inputCls} value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="">All areas</option>
            {areas.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-xs font-semibold text-slate-600">From</span>
          <input className={inputCls} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-slate-600">To</span>
          <input className={inputCls} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
        <p>
          <b className="text-ink">{filtered.length}</b> {filtered.length === 1 ? "order" : "orders"} · <b className="text-ink">{formatNPR(totalValue)}</b>
        </p>
        <button type="button" onClick={exportCsv} disabled={filtered.length === 0} className={`${btnGhost} text-sm`}>
          Export CSV
        </button>
      </div>

      {loading ? (
        <ul aria-hidden className="space-y-2">
          {[0, 1, 2, 3].map((i) => <li key={i} className="h-[92px] animate-pulse rounded-xl bg-slate-100" />)}
        </ul>
      ) : filtered.length === 0 ? (
        <Card>
          <p className="text-slate-600">
            {orders.length === 0 ? "No orders saved yet. When a customer sends an order on WhatsApp it appears here." : "No orders match these filters."}
          </p>
        </Card>
      ) : (
        <ul className="space-y-2">
          {filtered.map((o) => {
            const when = nptDateTime(o.created_at);
            return (
              <li key={o.id}>
                <Link href={`/admin/orders/${o.id}`} className="block rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:border-brand-blue active:scale-[0.99]">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-brand-blue">{o.ref}</span>
                    <OrderStatusBadge status={o.status} />
                  </div>
                  <p className="mt-1 font-semibold">
                    {o.customer_name} <span className="font-normal text-slate-500">· {o.area}</span>
                  </p>
                  <p className="text-sm text-slate-600">
                    {TYPE_LABEL[o.order_type] ?? o.order_type} · {itemCount(o)} {itemCount(o) === 1 ? "item" : "items"} · {formatNPR(orderTotal(o))}
                  </p>
                  <p className="text-xs text-slate-500">
                    {timeAgo(o.created_at)} · {when.time} {o.source === "manual" ? "· added by hand" : ""}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
