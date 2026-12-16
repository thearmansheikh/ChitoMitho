"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, Notice } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/client";
import { formatNPR } from "@/lib/format";
import { boundaries, hourLabel, nptDateTime, nptDayKey, nptHour, orderTotal } from "@/lib/ordersAdmin";
import type { Order } from "@/types/db";

type Row = Pick<Order, "created_at" | "status" | "area" | "order_type" | "customer_phone" | "items" | "items_subtotal" | "delivery_charge">;

const DAYS = 30;

function top(map: Map<string, number>, n = 5): [string, number][] {
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}
function bump(map: Map<string, number>, key: string, by = 1) {
  map.set(key, (map.get(key) ?? 0) + by);
}

/**
 * What the saved orders say: money and counts for today / this week / this month, the last 30 days
 * day by day, where orders come from and when, the favourite items and shops, and new vs returning customers.
 */
export default function OrdersInsights() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Read the clock once for this view: the charts and the day keys must all agree on "now".
  const [nowMs] = useState(() => Date.now());
  const b = useMemo(() => boundaries(new Date(nowMs)), [nowMs]);

  useEffect(() => {
    const since = new Date(Date.now() - (DAYS + 2) * 86_400_000).toISOString();
    createClient()
      .from("orders")
      .select("created_at, status, area, order_type, customer_phone, items, items_subtotal, delivery_charge")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(5000)
      .then(({ data, error: err }) => {
        if (err) setError(err.message);
        else setRows((data as Row[]) ?? []);
        setLoading(false);
      });
  }, []);

  const view = useMemo(() => {
    const live = rows.filter((r) => r.status !== "cancelled");
    const range = (since: Date) => {
      const inRange = rows.filter((r) => new Date(r.created_at) >= since);
      const kept = inRange.filter((r) => r.status !== "cancelled");
      return {
        count: inRange.length,
        delivered: inRange.filter((r) => r.status === "delivered").length,
        cancelled: inRange.filter((r) => r.status === "cancelled").length,
        value: kept.reduce((n, r) => n + orderTotal(r), 0),
      };
    };

    // Last 30 Nepal-time days, oldest first, counting every order placed that day.
    const dayKeys: string[] = [];
    for (let i = DAYS - 1; i >= 0; i--) dayKeys.push(nptDayKey(new Date(nowMs - i * 86_400_000).toISOString()));
    const perDay = new Map<string, number>();
    rows.forEach((r) => bump(perDay, nptDayKey(r.created_at)));
    const days = dayKeys.map((k) => ({ key: k, label: nptDateTime(`${k}T12:00:00+05:45`).date.replace(/ \d{4}$/, ""), n: perDay.get(k) ?? 0 }));
    const maxDay = Math.max(1, ...days.map((d) => d.n));

    const areas = new Map<string, number>();
    const items = new Map<string, number>();
    const shops = new Map<string, number>();
    const hours = new Array<number>(24).fill(0);
    const phones = new Map<string, number>();
    live.forEach((r) => {
      bump(areas, r.area);
      bump(phones, r.customer_phone);
      hours[nptHour(r.created_at)] += 1;
      const seenShop = new Set<string>();
      (r.items ?? []).forEach((i) => {
        bump(items, i.name, i.qty);
        if (i.shop && !seenShop.has(i.shop)) {
          seenShop.add(i.shop);
          bump(shops, i.shop);
        }
      });
    });
    const repeat = [...phones.values()].filter((n) => n >= 2).length;
    const returningOrders = [...phones.values()].filter((n) => n >= 2).reduce((n, x) => n + x, 0);
    const busiest = hours.indexOf(Math.max(...hours));

    return {
      today: range(b.today), week: range(b.week), month: range(b.month),
      days, maxDay, total30: rows.length,
      areas: top(areas), items: top(items, 8), shops: top(shops), hours, busiest,
      repeat, newCustomers: [...phones.values()].filter((n) => n === 1).length, returningOrders, customers: phones.size,
    };
  }, [rows, b, nowMs]);

  if (error) return <Notice error={error} />;
  if (loading) return <div className="h-40 animate-pulse rounded-xl bg-slate-100" />;
  if (rows.length === 0) {
    return (
      <Card>
        <h2 className="font-bold">Orders</h2>
        <p className="mt-1 text-sm text-slate-600">No orders saved yet. The figures appear here as soon as the first one comes in.</p>
      </Card>
    );
  }

  const ranges: [string, typeof view.today][] = [["Today", view.today], ["This week", view.week], ["This month", view.month]];

  return (
    <div className="space-y-3">
      <Card className="overflow-x-auto">
        <h2 className="mb-2 font-bold">Orders and value</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-500">
              <th className="py-1 pr-2 font-semibold"> </th>
              <th className="py-1 pr-2 font-semibold">Orders</th>
              <th className="py-1 pr-2 font-semibold">Delivered</th>
              <th className="py-1 pr-2 font-semibold">Cancelled</th>
              <th className="py-1 font-semibold">Value</th>
            </tr>
          </thead>
          <tbody>
            {ranges.map(([label, r]) => (
              <tr key={label} className="border-t">
                <td className="py-1.5 pr-2 font-semibold">{label}</td>
                <td className="py-1.5 pr-2">{r.count}</td>
                <td className="py-1.5 pr-2">{r.delivered}</td>
                <td className="py-1.5 pr-2">{r.cancelled}</td>
                <td className="py-1.5 whitespace-nowrap">{formatNPR(r.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1 text-xs text-slate-500">Value is items plus the delivery charge, leaving out cancelled orders.</p>
      </Card>

      <Card>
        <h2 className="mb-2 font-bold">Orders per day, last {DAYS} days</h2>
        <div role="img" aria-label={`Orders per day: ${view.days.filter((d) => d.n > 0).map((d) => `${d.label} ${d.n}`).join(", ") || "none"}`}>
          <div className="flex h-24 items-end gap-0.5" aria-hidden>
            {view.days.map((d) => (
              <div key={d.key} className="flex h-full flex-1 flex-col justify-end" title={`${d.label}: ${d.n}`}>
                <div className={d.n === view.maxDay && d.n > 0 ? "rounded-t bg-brand-red" : "rounded-t bg-brand-blue"} style={{ height: (d.n / view.maxDay) * 100 + "%", minHeight: d.n ? 3 : 0 }} />
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-slate-500" aria-hidden>
            <span>{view.days[0]?.label}</span>
            <span>{view.days[Math.floor(view.days.length / 2)]?.label}</span>
            <span>Today</span>
          </div>
        </div>
        <p className="mt-2 text-sm text-slate-600">{view.total30} {view.total30 === 1 ? "order" : "orders"} in the last {DAYS} days.</p>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card>
          <h2 className="mb-2 font-bold">Top areas</h2>
          <ul className="divide-y text-sm">
            {view.areas.map(([name, n]) => <li key={name} className="flex justify-between py-1.5"><span>{name}</span><b>{n}</b></li>)}
          </ul>
        </Card>
        <Card>
          <h2 className="mb-2 font-bold">Top items</h2>
          <ul className="divide-y text-sm">
            {view.items.map(([name, n]) => <li key={name} className="flex justify-between gap-2 py-1.5"><span>{name}</span><b>{n}</b></li>)}
          </ul>
        </Card>
        {view.shops.length > 0 && (
          <Card>
            <h2 className="mb-2 font-bold">Top cafés and shops</h2>
            <ul className="divide-y text-sm">
              {view.shops.map(([name, n]) => <li key={name} className="flex justify-between py-1.5"><span>{name}</span><b>{n}</b></li>)}
            </ul>
          </Card>
        )}
        <Card>
          <h2 className="mb-2 font-bold">Customers</h2>
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-slate-600">New (one order)</dt><dd className="font-bold">{view.newCustomers}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-600">Repeat (two or more)</dt><dd className="font-bold">{view.repeat}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-600">Orders from repeat customers</dt><dd className="font-bold">{view.returningOrders}</dd></div>
          </dl>
          <p className="mt-1 text-xs text-slate-500">Counted by phone number, cancelled orders left out.</p>
        </Card>
      </div>

      <Card>
        <h2 className="mb-2 font-bold">Busiest hours (Nepal time)</h2>
        <div role="img" aria-label={`Orders per hour: ${view.hours.map((n, h) => (n ? `${hourLabel(h)} ${n}` : "")).filter(Boolean).join(", ")}`}>
          <div className="flex h-24 items-end gap-0.5" aria-hidden>
            {view.hours.map((n, h) => (
              <div key={h} className="flex h-full flex-1 flex-col justify-end" title={`${hourLabel(h)}: ${n}`}>
                <div className={n === Math.max(...view.hours) && n > 0 ? "rounded-t bg-brand-red" : "rounded-t bg-brand-blue"} style={{ height: (n / Math.max(1, ...view.hours)) * 100 + "%", minHeight: n ? 3 : 0 }} />
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-slate-500" aria-hidden>
            {[0, 6, 12, 18, 23].map((h) => <span key={h}>{hourLabel(h)}</span>)}
          </div>
        </div>
        <p className="mt-2 text-sm text-slate-600">Busiest: <b>{hourLabel(view.busiest)}</b> ({view.hours[view.busiest] ?? 0} {view.hours[view.busiest] === 1 ? "order" : "orders"})</p>
      </Card>
    </div>
  );
}
