import type { Metadata } from "next";
import { getAreas, getSettings } from "@/lib/data";

export async function generateMetadata(): Promise<Metadata> {
  return localizedMeta("/parcel", {
    title: "Parcel pick and drop in Dharan",
    description: "Send a parcel anywhere in Dharan, Itahari or Biratnagar. Tell us the pickup and drop place and we handle the rest. Order on WhatsApp."
  });
}
import { toOrderConfig } from "@/lib/orderConfig";
import ParcelForm from "@/components/forms/ParcelForm";
import { localizedMeta } from "@/lib/meta";

export default async function ParcelPage() {
  const [settings, areas] = await Promise.all([getSettings(), getAreas()]);
  return <ParcelForm config={toOrderConfig(settings)} areas={areas} />;
}
