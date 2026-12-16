"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, Notice } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/client";
import { boundaries } from "@/lib/ordersAdmin";
import type { SiteEvent } from "@/types/db";

type Row = Pick<SiteEvent, "created_at" | "visitor_id" | "event" | "path" | "language" | "device" | "referrer" | "utm_source" | "props">;

const DAYS = 30;
const FETCH_LIMIT = 10_000;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Where a visit came from: the utm_source if the link carried one, otherwise the referring site. */
function sourceOf(r: Row): string {
  if (r.utm_source) return cap(r.utm_source);
  if (!r.referrer) return "Direct";
  try {
    const host = new URL(r.referrer).hostname.replace(/^www\./, "");
    if (host.includes("instagram")) return "Instagram";
    if (host.includes("tiktok")) return "TikTok";
    if (host.includes("google")) return "Google";
    if (host.includes("facebook") || host.startsWith("fb.") || host.includes(".fb.")) return "Facebook";
    if (host.includes("youtube")) return "YouTube";
    return host;
  } catch {
    return "Direct";
  }
}

function top(map: Map<string, number>, n = 6): [string, number][] {
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}
function bump(map: Map<string, number>, key: string) {
  map.set(key, (map.get(key) ?? 0) + 1);
}

/**
 * How many people came, how many ordered, and where they came from — the anonymous visit counts
 * from /api/track. Nothing here identifies a person: every figure is a count of random visitor ids.
 */
export default function VisitorInsights() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowMs] = useState(() => Date.now());
  const b = useMemo(() => boundaries(new Date(nowMs)), [nowMs]);

  useEffect(() => {
    const since = new Date(nowMs - (DAYS + 2) * 86_400_000).toISOString();
    createClient()
      .from("site_events")
      .select("created_at, visitor_id, event, path, language, device, referrer, utm_source, props")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(FETCH_LIMIT)
      .then(({ data, error: err }) => {
        if (err) setError(err.message);
        else setRows((data as Row[]) ?? []);
        setLoading(false);
      });
  }, [nowMs]);

  const view = useMemo(() => {
    const visitorsSince = (since: Date | null) => {
      const set = new Set<string>();
      rows.forEach((r) => {
        if (!since || new Date(r.created_at) >= since) set.add(r.visitor_id);
      });
      return set.size;
    };
    const sevenDays = new Date(nowMs - 7 * 86_400_000);

    // Funnel over the whole window: one visitor counts once per step.
    const step = (event: string) => new Set(rows.filter((r) => r.event === event).map((r) => r.visitor_id)).size;
    const visited = step("page_view");
    const funnel = [
      ["Visited the site", visited],
      ["Added something to the basket", step("item_added_to_basket")],
      ["Started an order", step("order_started")],
      ["Sent the order on WhatsApp", step("order_submitted")],
    ] as const;

    const pages = new Map<string, number>();
    const categories = new Map<string, number>();
    const sources = new Map<string, Set<string>>();
    const devices = new Map<string, Set<string>>();
    const languages = new Map<string, Set<string>>();
    rows.forEach((r) => {
      if (r.event === "page_view") {
        bump(pages, r.path || "/");
        const s = sourceOf(r);
        if (!sources.has(s)) sources.set(s, new Set());
        sources.get(s)!.add(r.visitor_id);
      }
      if (r.event === "category_opened") {
        const c = r.props && typeof r.props === "object" ? (r.props as { category?: unknown }).category : null;
        if (typeof c === "string" && c) bump(categories, c);
      }
      const d = r.device ?? "unknown";
      if (!devices.has(d)) devices.set(d, new Set());
      devices.get(d)!.add(r.visitor_id);
      const l = r.language ?? "unknown";
      if (!languages.has(l)) languages.set(l, new Set());
      languages.get(l)!.add(r.visitor_id);
    });

    return {
      today: visitorsSince(b.today), week: visitorsSince(b.week), month: visitorsSince(b.month), sevenDays: visitorsSince(sevenDays),
      funnel, visited,
      pages: top(pages, 8),
      categories: top(categories, 6),
      sources: [...sources.entries()].map(([k, v]) => [k, v.size] as [string, number]).sort((a, z) => z[1] - a[1]).slice(0, 6),
      devices: [...devices.entries()].map(([k, v]) => [k, v.size] as [string, number]).sort((a, z) => z[1] - a[1]),
      languages: [...languages.entries()].map(([k, v]) => [k, v.size] as [string, number]).sort((a, z) => z[1] - a[1]),
    };
  }, [rows, b, nowMs]);

  if (error) return <Notice error={error} />;
  if (loading) return <div className="h-40 animate-pulse rounded-xl bg-slate-100" />;
  if (rows.length === 0) {
    return (
      <Card>
        <h2 className="font-bold">Visitors</h2>
        <p className="mt-1 text-sm text-slate-600">No visits counted yet. They appear here as soon as someone opens the site.</p>
      </Card>
    );
  }

  const pct = (n: number) => (view.visited > 0 ? Math.round((n / view.visited) * 100) : 0);
  const langLabel = (k: string) => (k === "en" ? "English" : k === "ne" ? "नेपाली" : k);
  const deviceLabel = (k: string) => (k === "mobile" ? "Mobile" : k === "desktop" ? "Desktop" : k);

  return (
    <div className="space-y-3">
      <Card>
        <h2 className="mb-2 font-bold">Unique visitors</h2>
        <div className="grid grid-cols-3 gap-2 text-center">
          {([["Today", view.today], ["7 days", view.sevenDays], ["30 days", view.month]] as const).map(([label, n]) => (
            <div key={label} className="rounded-xl bg-slate-50 p-2">
              <p className="text-2xl font-extrabold text-brand-blue">{n}</p>
              <p className="text-xs text-slate-600">{label}</p>
            </div>
          ))}
        </div>
        <p className="mt-1 text-xs text-slate-500">Counted by the anonymous visitor id in the browser; admin pages and bots are left out.</p>
      </Card>

      <Card>
        <h2 className="mb-2 font-bold">From visiting to ordering (last {DAYS} days)</h2>
        {view.visited === 0 ? (
          <p className="text-sm text-slate-600">No visits counted yet.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {view.funnel.map(([label, n]) => (
              <li key={label}>
                <div className="flex justify-between">
                  <span>{label}</span>
                  <span className="whitespace-nowrap"><b>{n}</b> <span className="text-slate-500">({pct(n)}%)</span></span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-slate-100" aria-hidden>
                  <div className="h-2 rounded-full bg-brand-blue" style={{ width: Math.min(100, pct(n)) + "%" }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card>
          <h2 className="mb-2 font-bold">Top pages</h2>
          <ul className="divide-y text-sm">
            {view.pages.map(([p, n]) => <li key={p} className="flex justify-between gap-2 py-1.5"><span className="break-all">{p}</span><b>{n}</b></li>)}
          </ul>
        </Card>
        <Card>
          <h2 className="mb-2 font-bold">Categories opened</h2>
          {view.categories.length === 0 ? <p className="text-sm text-slate-600">Nothing yet.</p> : (
            <ul className="divide-y text-sm">
              {view.categories.map(([c, n]) => <li key={c} className="flex justify-between py-1.5"><span className="capitalize">{c}</span><b>{n}</b></li>)}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="mb-2 font-bold">Where visitors came from</h2>
          <ul className="divide-y text-sm">
            {view.sources.map(([s, n]) => <li key={s} className="flex justify-between gap-2 py-1.5"><span className="break-all">{s}</span><b>{n}</b></li>)}
          </ul>
        </Card>
        <Card>
          <h2 className="mb-2 font-bold">Device and language</h2>
          <ul className="divide-y text-sm">
            {view.devices.map(([d, n]) => <li key={`d-${d}`} className="flex justify-between py-1.5"><span>{deviceLabel(d)}</span><b>{n}</b></li>)}
            {view.languages.map(([l, n]) => <li key={`l-${l}`} className="flex justify-between py-1.5"><span>{langLabel(l)}</span><b>{n}</b></li>)}
          </ul>
        </Card>
      </div>
    </div>
  );
}
