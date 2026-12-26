"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useBasket } from "@/context/BasketContext";
import { normalizeIntlPhone, normalizeNepalPhone } from "@/lib/phone";
import { formatNPR } from "@/lib/format";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { deviceKind, newPendingOrder, saveOrder, type SaveOrderItem } from "@/lib/orderSave";
import { visitorId } from "@/lib/visitor";
import { track } from "@/lib/track";
import type { Area } from "@/types/db";

const input = "w-full min-h-[48px] rounded-lg border border-slate-300 px-3 py-2 text-base focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/30";

/**
 * "Send love home": a gift ordered from abroad for someone in Nepal. The sender's WhatsApp number can be
 * from any country; the recipient's must be a Nepal mobile, because the rider calls it. The order is
 * saved and sent exactly like every other order — the sender's details are kept on gift orders only.
 */
export default function SendGiftForm({ whatsapp, areas, openTime, closeTime }: { whatsapp: string; areas: Area[]; openTime: string; closeTime: string }) {
  const t = useTranslations("sendGifts");
  const locale = useLocale();
  const { lines, total, extras } = useBasket();
  const [f, setF] = useState({
    senderName: "", senderPhone: "", country: "",
    recipientName: "", recipientPhone: "", areaId: "", tole: "", landmark: "",
    date: "", time: "", surprise: false, photo: false,
  });
  const [err, setErr] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<{ url: string; ref: string } | null>(null);
  const set = (k: keyof typeof f, v: string | boolean) => { setF({ ...f, [k]: v }); setErr((e) => ({ ...e, [k]: "" })); };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (f.senderName.trim().length < 2) next.senderName = t("required");
    if (!normalizeIntlPhone(f.senderPhone).ok) next.senderPhone = t("senderPhoneInvalid");
    if (!f.country.trim()) next.country = t("required");
    if (f.recipientName.trim().length < 2) next.recipientName = t("required");
    const rp = normalizeNepalPhone(f.recipientPhone);
    if (!rp.ok) next.recipientPhone = t("recipientPhoneInvalid");
    if (!f.areaId) next.areaId = t("required");
    if (!f.tole.trim() && !f.landmark.trim()) next.tole = t("addressRequired");
    if (f.time && !f.date) next.date = t("dateNeeded");
    setErr(next);
    if (Object.keys(next).length > 0) return;
    if (lines.length === 0) { setErr({ form: t("needItems") }); return; }

    const sp = normalizeIntlPhone(f.senderPhone);
    const senderPhone = sp.ok ? sp.e164 : "";
    const area = areas.find((a) => a.id === f.areaId);
    const areaName = area ? (locale === "ne" ? area.name_ne || area.name : area.name) : "";
    const pending = newPendingOrder();
    const when = [f.date, f.time].filter(Boolean).join(" ");

    const itemLines = lines.map((l) => `• ${locale === "ne" ? l.nameNe || l.name : l.name} × ${l.qty} – ${formatNPR(l.price * l.qty)}`);
    const msg = [
      t("waHeader"),
      `${t("waRef")}: ${pending.ref}`,
      `${t("waFrom")}: ${f.senderName.trim()} (${f.country.trim()}) ${senderPhone}`,
      `${t("waTo")}: ${f.recipientName.trim()} ${rp.ok ? rp.e164 : f.recipientPhone}`,
      `${t("waArea")}: ${areaName}`,
      `${t("waAddress")}: ${[f.tole.trim(), f.landmark.trim()].filter(Boolean).join(", ")}`,
      ...(when ? [`${t("waWhen")}: ${when} (${t("nepalTime")})`] : []),
      `${t("waSurprise")}: ${f.surprise ? t("yes") : t("no")}`,
      `${t("waPhoto")}: ${f.photo ? t("yes") : t("no")}`,
      ...(extras.gift.message.trim() ? [`${t("waCard")}: “${extras.gift.message.trim()}”`] : []),
      "",
      ...itemLines,
      `${t("waTotal")}: ${formatNPR(total)}`,
      t("waDelivery"),
    ].join("\n");

    const items: SaveOrderItem[] = lines.map((l) => ({
      id: l.itemId, name: l.name, ...(l.nameNe ? { name_ne: l.nameNe } : {}), qty: l.qty, unit_price: l.price,
      ...(l.placeName ? { shop: l.placeName } : {}), ...(l.options?.length ? { options: l.options.map((o) => o.choice) } : {}),
      ...(l.note.trim() ? { note: l.note.trim() } : {}),
    }));

    saveOrder({
      id: pending.id, ref: pending.ref, order_type: "gifts",
      customer_name: f.recipientName.trim(), customer_phone: rp.ok ? rp.e164 : f.recipientPhone,
      area: areaName, area_id: area?.id ?? null, area_group: area?.area_group ?? null,
      address: [f.tole.trim(), f.landmark.trim()].filter(Boolean).join(", ").slice(0, 300),
      notes: [
        `From abroad: ${f.senderName.trim()} (${f.country.trim()}) ${senderPhone}`,
        when ? `Deliver on: ${when} (Nepal time)` : "",
        `Keep it a surprise: ${f.surprise ? "yes" : "no"}`,
        `Send a photo: ${f.photo ? "yes" : "no"}`,
        extras.gift.message.trim() ? `Card message: ${extras.gift.message.trim()}` : "",
      ].filter(Boolean).join("\n").slice(0, 500),
      payment: "cod",
      items,
      language: locale === "ne" ? "ne" : "en",
      visitor_id: visitorId(),
      referrer: typeof document !== "undefined" && document.referrer ? document.referrer.slice(0, 300) : null,
      device: deviceKind(),
      website: "",
      sender_name: f.senderName.trim(), sender_phone: senderPhone, sender_country: f.country.trim(),
      recipient_name: f.recipientName.trim(), recipient_phone: rp.ok ? rp.e164 : "",
      keep_surprise: f.surprise, want_photo: f.photo,
    });
    track("order_submitted", { service: "gifts", items: items.length });
    try { localStorage.setItem("cm-order-sent", "1"); } catch { /* private mode */ }
    const url = buildWhatsAppUrl(whatsapp, msg);
    window.open(url, "_blank");
    setSent({ url, ref: pending.ref });
  }

  if (sent) {
    return (
      <div className="space-y-3 rounded-2xl bg-white p-5 text-center shadow-card ring-1 ring-slate-200/70">
        <p className="text-5xl" aria-hidden>✅</p>
        <h2 className="text-xl font-extrabold text-brand-blue">{t("sentTitle")}</h2>
        <p className="text-slate-700">{t("sentBody")}</p>
        <p className="text-sm text-slate-500">{t("sentRef", { ref: sent.ref })}</p>
        <a href={sent.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-green-700 px-5 font-bold text-white">💬 {t("openAgain")}</a>
      </div>
    );
  }

  const errText = (k: string) => (err[k] ? <span role="alert" className="block text-sm text-brand-red">{err[k]}</span> : null);

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200/70">
      <h2 className="text-lg font-bold text-brand-blue">{t("senderTitle")}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="text-sm font-semibold">{t("senderName")} *</span>
          <input className={input} value={f.senderName} onChange={(e) => set("senderName", e.target.value)} aria-invalid={!!err.senderName} />{errText("senderName")}</label>
        <label className="block"><span className="text-sm font-semibold">{t("senderPhone")} *</span>
          <input className={input} type="tel" placeholder="+44 7700 900123" value={f.senderPhone} onChange={(e) => set("senderPhone", e.target.value)} aria-invalid={!!err.senderPhone} />
          <span className="block text-xs text-slate-500">{t("senderPhoneHelp")}</span>{errText("senderPhone")}</label>
        <label className="block sm:col-span-2"><span className="text-sm font-semibold">{t("country")} *</span>
          <input className={input} placeholder={t("countryPlaceholder")} value={f.country} onChange={(e) => set("country", e.target.value)} aria-invalid={!!err.country} />{errText("country")}</label>
      </div>

      <h2 className="text-lg font-bold text-brand-blue">{t("recipientTitle")}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="text-sm font-semibold">{t("recipientName")} *</span>
          <input className={input} value={f.recipientName} onChange={(e) => set("recipientName", e.target.value)} aria-invalid={!!err.recipientName} />{errText("recipientName")}</label>
        <label className="block"><span className="text-sm font-semibold">{t("recipientPhone")} *</span>
          <input className={input} type="tel" placeholder="98XXXXXXXX" value={f.recipientPhone} onChange={(e) => set("recipientPhone", e.target.value)} aria-invalid={!!err.recipientPhone} />
          <span className="block text-xs text-slate-500">{t("recipientPhoneHelp")}</span>{errText("recipientPhone")}</label>
        <label className="block"><span className="text-sm font-semibold">{t("area")} *</span>
          <select className={input} value={f.areaId} onChange={(e) => set("areaId", e.target.value)} aria-invalid={!!err.areaId}>
            <option value="">{t("areaChoose")}</option>
            {areas.filter((a) => a.is_active !== false).map((a) => (<option key={a.id} value={a.id}>{locale === "ne" ? a.name_ne || a.name : a.name}</option>))}
          </select>{errText("areaId")}</label>
        <label className="block"><span className="text-sm font-semibold">{t("tole")} *</span>
          <input className={input} value={f.tole} onChange={(e) => set("tole", e.target.value)} aria-invalid={!!err.tole} />{errText("tole")}</label>
        <label className="block sm:col-span-2"><span className="text-sm font-semibold">{t("landmark")}</span>
          <input className={input} value={f.landmark} onChange={(e) => set("landmark", e.target.value)} /></label>
      </div>

      <h2 className="text-lg font-bold text-brand-blue">{t("whenTitle")}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="text-sm font-semibold">{t("date")}</span>
          <input className={input} type="date" value={f.date} onChange={(e) => set("date", e.target.value)} />{errText("date")}</label>
        <label className="block"><span className="text-sm font-semibold">{t("time")}</span>
          <input className={input} type="time" value={f.time} onChange={(e) => set("time", e.target.value)} />
          <span className="block text-xs text-slate-500">{t("timeHelp", { open: openTime, close: closeTime })}</span></label>
      </div>
      <label className="flex items-start gap-2"><input type="checkbox" className="mt-1 h-5 w-5" checked={f.surprise} onChange={(e) => set("surprise", e.target.checked)} />
        <span className="text-sm">{t("surprise")}<span className="block text-xs text-slate-500">{t("surpriseHelp")}</span></span></label>
      <label className="flex items-start gap-2"><input type="checkbox" className="mt-1 h-5 w-5" checked={f.photo} onChange={(e) => set("photo", e.target.checked)} />
        <span className="text-sm">{t("photo")}<span className="block text-xs text-slate-500">{t("photoHelp")}</span></span></label>

      <button type="submit" className="min-h-[56px] w-full rounded-xl bg-green-700 text-lg font-bold text-white">💬 {t("send")}</button>
      {err.form && <p role="alert" className="text-center text-sm font-semibold text-brand-red">{err.form}</p>}
      <p className="text-center text-xs text-slate-500">{t("payNote")}</p>
    </form>
  );
}
