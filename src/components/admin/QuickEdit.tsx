"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { btnPrimary, Card, Field, inputCls, Notice } from "@/components/admin/ui";

/**
 * The changes an owner makes from the phone in a hurry: pause orders, put up an announcement,
 * and change the shop's hours. One tap for the switch, one Save for the text — the rest of the
 * settings stay on /admin/settings.
 */
export default function QuickEdit() {
  const [paused, setPaused] = useState<boolean | null>(null);
  const [f, setF] = useState({ pause_message: "", announcement: "", open_time: "", close_time: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  useEffect(() => {
    createClient().from("settings").select("orders_paused,pause_message,announcement,open_time,close_time").eq("id", 1).maybeSingle().then(({ data, error }) => {
      if (error) return setError(error.message);
      if (!data) return setError("No settings row found. Open Settings to create it.");
      const s = data as { orders_paused: boolean; pause_message: string | null; announcement: string | null; open_time: string | null; close_time: string | null };
      setPaused(!!s.orders_paused);
      setF({
        pause_message: s.pause_message ?? "",
        announcement: s.announcement ?? "",
        open_time: (s.open_time ?? "10:00").slice(0, 5),
        close_time: (s.close_time ?? "22:00").slice(0, 5),
      });
    });
  }, []);

  async function togglePaused() {
    if (paused === null) return;
    const next = !paused;
    setBusy(true); setError(null); setOk(null);
    const { error } = await createClient().from("settings").update({ orders_paused: next }).eq("id", 1);
    setBusy(false);
    if (error) return setError(error.message);
    setPaused(next);
    setOk(next ? "Orders are paused. The site tells customers to come back soon." : "Orders are open again.");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setOk(null);
    const { error } = await createClient().from("settings").update({
      pause_message: f.pause_message.trim() || null,
      announcement: f.announcement.trim() || null,
      open_time: f.open_time,
      close_time: f.close_time,
    }).eq("id", 1);
    setBusy(false);
    if (error) return setError(error.message);
    setOk("Saved. The site updates within a minute.");
  }

  return (
    <Card>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-extrabold text-brand-blue">Quick edit</h2>
        <Link href="/admin/settings" className="text-sm font-semibold text-brand-blue underline">All settings →</Link>
      </div>
      <Notice error={error} ok={ok} />

      <button
        type="button"
        onClick={togglePaused}
        disabled={paused === null || busy}
        aria-pressed={paused === true}
        className={`mt-3 flex min-h-[56px] w-full items-center justify-between gap-3 rounded-lg border px-4 text-left font-semibold disabled:opacity-50 ${paused ? "border-brand-red bg-red-50 text-brand-red" : "border-slate-300 bg-white text-ink"}`}
      >
        <span>
          {paused === null ? "Loading…" : paused ? "Orders are paused" : "Orders are open"}
          <span className="block text-xs font-normal text-slate-600">{paused ? "Tap to open them again" : "Tap to pause all orders"}</span>
        </span>
        <span aria-hidden className={`h-6 w-11 shrink-0 rounded-full ${paused ? "bg-brand-red" : "bg-slate-300"} relative`}>
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${paused ? "left-[1.375rem]" : "left-0.5"}`} />
        </span>
      </button>

      <form onSubmit={save} className="mt-4 space-y-3">
        <Field label="Announcement at the top of the site">
          <input className={inputCls} value={f.announcement} onChange={(e) => setF({ ...f, announcement: e.target.value })} placeholder="e.g. Free delivery on orders over Rs. 1000 today" />
        </Field>
        <Field label="Message shown while orders are paused">
          <input className={inputCls} value={f.pause_message} onChange={(e) => setF({ ...f, pause_message: e.target.value })} placeholder="e.g. Back at 4 pm — heavy rain" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Opens"><input type="time" required className={inputCls} value={f.open_time} onChange={(e) => setF({ ...f, open_time: e.target.value })} /></Field>
          <Field label="Closes"><input type="time" required className={inputCls} value={f.close_time} onChange={(e) => setF({ ...f, close_time: e.target.value })} /></Field>
        </div>
        <p className="text-xs text-slate-500">These two times apply when every day has the same hours. For different hours on different days, use Settings.</p>
        <button className={btnPrimary} disabled={busy || paused === null}>{busy ? "Saving…" : "Save"}</button>
      </form>
    </Card>
  );
}
