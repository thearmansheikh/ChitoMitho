import { getTranslations } from "next-intl/server";

/** Three plain promises, under the search box: when we open, how you pay, how you order. */
export default async function TrustStrip() {
  const t = await getTranslations("home");
  const items = [
    { icon: "🕒", text: t("chipHours"), tint: "bg-blue-100" },
    { icon: "💵", text: t("chipPay"), tint: "bg-amber-100" },
    { icon: "💬", text: t("chipWhatsapp"), tint: "bg-green-100" },
  ];
  return (
    <ul className="grid grid-cols-3 gap-2">
      {items.map((i) => (
        <li key={i.text} className="flex flex-col items-center gap-1.5 rounded-2xl bg-white p-3 text-center shadow-card ring-1 ring-slate-200/70">
          <span aria-hidden className={`flex h-9 w-9 items-center justify-center rounded-xl text-lg ${i.tint}`}>{i.icon}</span>
          <span className="text-[11px] font-semibold leading-tight text-ink">{i.text}</span>
        </li>
      ))}
    </ul>
  );
}
