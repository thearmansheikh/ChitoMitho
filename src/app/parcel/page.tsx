import type { Metadata } from "next";
import { getAreas, getSettings } from "@/lib/data";
import { toOrderConfig } from "@/lib/orderConfig";
import ParcelForm from "@/components/forms/ParcelForm";
import ServiceGuide from "@/components/guide/ServiceGuide";
import { localizedMeta } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  return localizedMeta("/parcel", {
    title: "Parcel pick-up and drop in Dharan",
    description: "Send a parcel anywhere in Dharan, Itahari or Biratnagar. Tell us the pickup and drop place and we handle the rest. Order on WhatsApp."
  });
}

export default async function ParcelPage() {
  const [settings, areas] = await Promise.all([getSettings(), getAreas()]);
  return (
    <div className="space-y-6">
      <ParcelForm config={toOrderConfig(settings)} areas={areas} />
      <ServiceGuide page="parcel" />
    </div>
  );
}
