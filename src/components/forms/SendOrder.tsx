"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import type { SheetExtra } from "./DetailsSheet";
import { formatNPR, isOpenNow } from "@/lib/format";
import { openStatus } from "@/lib/openStatus";
import { fixedChargeOf } from "@/lib/areaCharges";
import { loadDetails, normalizePhone, saveDetails, type Details } from "@/lib/details";
import { pick } from "@/lib/names";
import { buildWhatsAppUrl, type Customer, type Lang } from "@/lib/whatsapp";
import { openWhatsApp } from "@/lib/openWhatsApp";
import { deviceKind, newPendingOrder, saveOrder, type SaveOrderItem } from "@/lib/orderSave";
import { visitorId } from "@/lib/visitor";
import { track } from "@/lib/track";
import { ORDER_REQUEST_EVENT } from "@/components/WhatsAppLink";
import type { Area, Service } from "@/types/db";
// The sheet is only needed after the customer taps the order button.
const DetailsSheet = dynamic(() => import("./DetailsSheet"));

export interface OrderConfig {
  openTime: string;
  closeTime: string;
  /** Tomorrow's hours, when they differ from today's. */
  tomorrowOpen?: string | null;
  tomorrowClose?: string | null;
  paused: boolean;
  pauseMessage: string | null;
  pauseMessageNe?: string | null;
  whatsapp: string;
  /** The delivery charge starts from this amount. Null: say only that it is not fixed. */
  deliveryFrom?: number | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What this order is, for the record saved in the database. */
export interface OrderDraft {
  /** The priced lines. Parcel and "anything" have none: their detail goes in notes. */
  items: SaveOrderItem[];
  /** Anything the form itself needs to tell the team, saved with the customer's own note. */
  notes?: string;
}

/**
 * Count the order (never the customer). Fire and forget: it is never awaited, so WhatsApp opens inside the tap.
 * keepalive lets the request finish even when the phone switches to the WhatsApp app straight away.
 */
function logOrderClick(row: { service: Service; place_id: string | null; items_total_npr: number | null; area_id: string | null }) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return;
  try {
    void fetch(`${url}/rest/v1/order_clicks`, {
      method: "POST",
      keepalive: true,
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({
        service: row.service,
        place_id: row.place_id && UUID.test(row.place_id) ? row.place_id : null,
        items_total_npr: row.items_total_npr,
        area_id: row.area_id && UUID.test(row.area_id) ? row.area_id : null,
      }),
    }).catch(() => { /* ignore: counting must never block an order */ });
  } catch {
    /* ignore */
  }
}

export default function SendOrder({ service, placeId, itemsTotal, build, draft, validate, config, areas, onDone, onSent, label, allowSchedule = true, openOnRequest = false, whenTitle }: {
  service: Service;
  placeId: string | null;
  itemsTotal: number | null;
  build: (customer: Customer, lang: Lang) => string;
  /** The lines and extra notes saved with the order, alongside the WhatsApp message. */
  draft?: (customer: Customer, lang: Lang) => OrderDraft;
  /** Return an error message if the form is incomplete; shown instead of opening the sheet.
   *  Return "" to block without a message here (the form shows its own, next to the fields). */
  validate?: () => string | null;
  config: OrderConfig;
  areas: Area[];
  onDone?: () => void;
  /** Called once the order has been handed to WhatsApp (used to remember it for "Order again"). */
  onSent?: () => void;
  /** Offer "as soon as possible / later" in the details sheet. Off for gifts, which pick their own date. */
  allowSchedule?: boolean;
  /** Open the details form when the header or bottom-bar WhatsApp button is tapped with a full basket (or /basket?order=1 is opened). */
  openOnRequest?: boolean;
  /** Replaces "When do you want it?" (for parcels: when should we pick it up). */
  whenTitle?: string;
  label?: string;
}) {
  const t = useTranslations("order");
  const h = useTranslations("home");
  const b = useTranslations("basket");
  const locale = useLocale() as Lang;
  const router = useRouter();

  const [sheet, setSheet] = useState(false);
  const [saved, setSaved] = useState<Details | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentUrl, setSentUrl] = useState<string | null>(null);
  const [sentRef, setSentRef] = useState<string | null>(null);
  const [open, setOpen] = useState(() => isOpenNow(config.openTime, config.closeTime));
  /** The id and ref of the order being filled in. One per attempt, so a double tap saves one row. */
  const pendingRef = useRef<{ id: string; ref: string } | null>(null);
  /** Set on the first tap of the send button, so a second tap cannot send the same order twice. */
  const sendingRef = useRef(false);

  useEffect(() => {
    const tick = () => setOpen(isOpenNow(config.openTime, config.closeTime));
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [config.openTime, config.closeTime]);

  // Paused (holiday, rain, a closed weekday) blocks ordering. Merely being outside opening hours does not: the customer orders for later.
  const blocked = config.paused ? (config.pauseMessage ? pick(config.pauseMessage, config.pauseMessageNe, locale) : h("paused")) : null;
  const closedNow = !config.paused && !open;
  const tomorrow = config.tomorrowOpen ? { open: config.tomorrowOpen, close: config.tomorrowClose ?? config.closeTime } : null;
  const status = openStatus({ open: config.openTime, close: config.closeTime }, tomorrow);
  const closedText = closedNow && !status.open ? h(status.opensTomorrow ? "closedOpensTomorrow" : "closedOpensToday", { time: status.opensAt }) : null;

  function start() {
    setError(null);
    if (blocked) return;
    const v = validate?.();
    if (v !== null && v !== undefined) {
      if (v) setError(v);
      return;
    }
    // A fresh id and ref for this order; the ref is already in the message the customer reviews.
    pendingRef.current = newPendingOrder();
    sendingRef.current = false;
    track("order_started", { service });
    setSaved(loadDetails());
    setSheet(true);
  }

  // The latest start(), so the listeners below never run an old copy.
  const startRef = useRef(start);
  startRef.current = start;
  useEffect(() => {
    if (!openOnRequest) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("order") === "1") {
      params.delete("order");
      const rest = params.toString();
      window.history.replaceState(window.history.state, "", window.location.pathname + (rest ? "?" + rest : ""));
      startRef.current();
    }
    const run = () => startRef.current();
    window.addEventListener(ORDER_REQUEST_EVENT, run);
    return () => window.removeEventListener(ORDER_REQUEST_EVENT, run);
  }, [openOnRequest]);

  /** The exact message the customer's WhatsApp will open with, built the same way for the preview and the send. */
  function makeText(d: Details, note: string, extra: SheetExtra) {
    const area = areas.find((a) => a.id === d.areaId);
    const areaName = area ? pick(area.name, area.name_ne, locale) : "";
    const groupName = area ? t(`groups.${area.area_group}`) : "";
    // "Dharan-5" already names the town, so it is not written as "Dharan – Dharan-5".
    const fixedFor = (a: Area | undefined) => {
      const amount = a ? fixedChargeOf(a) : null;
      return a && amount !== null ? { area: pick(a.name, a.name_ne, locale), amount } : null;
    };
    const areaText = area ? (areaName.startsWith(groupName) ? areaName : `${groupName} – ${areaName}`) : d.areaOther;
    const customer: Customer = {
      ref: pendingRef.current?.ref, scheduled: allowSchedule, deliveryFrom: config.deliveryFrom ?? null, deliveryFixed: fixedFor(area),
      name: d.name, phone: d.phone, phone2: d.phone2, area: areaText, tole: d.tole, house: d.house, landmark: d.landmark,
      location: extra.location, deliverAt: extra.deliverAt, payment: d.payment, note,
    };
    const text = build(customer, locale);
    return { text, area, customer };
  }

  /** Runs inside the customer's tap. Nothing here waits, so the phone allows WhatsApp to open. */
  function confirm(d: Details, note: string, extra: SheetExtra) {
    // Re-check at the moment of sending: the page may have been open since before closing time.
    // A closed shop only takes orders for later: an "as soon as possible" order is refused.
    const nowOpen = isOpenNow(config.openTime, config.closeTime);
    if (config.paused || (!nowOpen && allowSchedule && !extra.deliverAt)) {
      setSheet(false);
      setOpen(nowOpen);
      return;
    }
    // A second tap while the first is still being handled is the same order, not a new one.
    if (sendingRef.current) return;
    sendingRef.current = true;
    saveDetails(d);

    const pending = pendingRef.current ?? (pendingRef.current = newPendingOrder());
    const { text, area, customer } = makeText(d, note, extra);
    const url = buildWhatsAppUrl(config.whatsapp, text);

    // All of this happens inside the tap and none of it waits for anything: the order is saved (it
    // carries on in the background even if the phone switches to WhatsApp), counted, then WhatsApp
    // opens. If the save fails, WhatsApp still opens — an order is never lost to a server.
    const order = draft?.(customer, locale);
    logOrderClick({ service, place_id: placeId, items_total_npr: itemsTotal, area_id: area?.id ?? null });
    saveOrder({
      id: pending.id,
      ref: pending.ref,
      order_type: service,
      customer_name: customer.name,
      customer_phone: "+977" + normalizePhone(customer.phone),
      area: customer.area,
      area_id: area?.id ?? null,
      area_group: area?.area_group ?? null,
      address: [customer.tole, customer.house, customer.landmark].filter(Boolean).join(", ").slice(0, 300),
      notes: [customer.note.trim(), order?.notes?.trim()].filter(Boolean).join("\n").slice(0, 500),
      payment: customer.payment,
      items: order?.items ?? [],
      language: locale,
      visitor_id: visitorId(),
      referrer: typeof document !== "undefined" && document.referrer ? document.referrer.slice(0, 300) : null,
      device: deviceKind(),
      website: "",
    });
    track("order_submitted", { service, items: order?.items.length ?? 0 });
    // Remembers that an order was sent: the "add to home screen" hint only ever appears after one.
    try { localStorage.setItem("cm-order-sent", "1"); } catch { /* private mode: the hint simply waits */ }
    openWhatsApp(url);
    setSentUrl(url);
    setSentRef(pending.ref);
    setSheet(false);
    setBusy(false);
    onSent?.();
  }

  if (sentUrl) {
    return (
      <div role="dialog" aria-modal="true" aria-labelledby="sent-title" className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-white p-6 sm:items-center">
        <div className="w-full max-w-sm space-y-4 text-center">
          <p className="text-6xl" aria-hidden>✅</p>
          <h2 id="sent-title" className="text-2xl font-extrabold text-brand-blue">{t("sentTitle")}</h2>
          <p className="text-slate-700">{t("sentBody")}</p>
          {sentRef && (
            <div className="rounded-2xl bg-blue-50 p-4 ring-1 ring-blue-100">
              <p className="text-lg font-extrabold text-brand-blue">{t("sentRef", { ref: sentRef })}</p>
              <p className="mt-1 text-sm text-slate-600">{t("sentRefHelp")}</p>
            </div>
          )}
          <div className="rounded-2xl bg-slate-50 p-4 text-left">
            <p className="mb-2 font-bold">{t("nextTitle")}</p>
            <ol className="space-y-2 text-sm text-slate-700">
              {(["next1", "next2", "next3"] as const).map((k, i) => (
                <li key={k} className="flex gap-3">
                  <span aria-hidden className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-brand-red text-xs font-bold text-white">{i + 1}</span>
                  <span>{k === "next2" && config.deliveryFrom != null ? t("next2From", { amount: formatNPR(config.deliveryFrom) }) : t(k)}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-xs text-slate-500">{t("hoursLine", { open: config.openTime.slice(0, 5), close: config.closeTime.slice(0, 5) })}</p>
            <a href="/help" target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-blue underline">{t("helpLink")}</a>
          </div>
          <a href={sentUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-[56px] w-full items-center justify-center rounded-xl bg-green-700 text-lg font-bold text-white">
            💬 {t("sentAgain")}
          </a>
          <button type="button" className="min-h-[52px] w-full rounded-xl border border-slate-300 font-bold"
            onClick={() => { sendingRef.current = false; pendingRef.current = null; onDone?.(); router.push("/"); }}>
            {t("sentDone")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <button type="button" onClick={start} disabled={!!blocked}
        className="min-h-[56px] w-full rounded-xl bg-green-700 text-lg font-bold text-white disabled:opacity-50">
        💬 {label ?? b("orderOnWhatsapp")}
      </button>
      {blocked && <p role="status" className="mt-2 rounded-lg bg-yellow-50 p-3 text-sm font-semibold text-yellow-900">{blocked}</p>}
      {closedText && <p role="status" className="mt-2 rounded-lg bg-yellow-50 p-3 text-sm font-semibold text-yellow-900">{closedText}<span className="block font-normal">{h("closedOrderLater")}</span></p>}
      {error && <p role="alert" className="mt-2 rounded-lg bg-red-50 p-3 text-sm font-semibold text-brand-red">{error}</p>}
      <DetailsSheet
        open={sheet} onClose={() => setSheet(false)} onConfirm={confirm} areas={areas} initial={saved} busy={busy}
        openTime={config.openTime} closeTime={config.closeTime} tomorrowOpen={config.tomorrowOpen ?? null} tomorrowClose={config.tomorrowClose ?? null} closedNow={closedNow} allowSchedule={allowSchedule} whenTitle={whenTitle} deliveryFrom={config.deliveryFrom ?? null}
        preview={(d, note, extra) => makeText(d, note, extra).text}
      />
    </>
  );
}
