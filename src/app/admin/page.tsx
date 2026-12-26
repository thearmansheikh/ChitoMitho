import Link from "next/link";
import { Card } from "@/components/admin/ui";
import DashboardStats from "@/components/admin/DashboardStats";
import QuickEdit from "@/components/admin/QuickEdit";
import OrdersInsights from "@/components/admin/OrdersInsights";
import VisitorInsights from "@/components/admin/VisitorInsights";

const TILES = [
  ["/admin/orders", "Orders", "Every order saved, live"],
  ["/admin/orders/new", "New order", "Add a phone or WhatsApp order"],
  ["/admin/places", "Places", "Cafés, restaurants, shops"],
  ["/admin/items", "Items", "Menus, prices, sold-out"],
  ["/admin/groceries", "Groceries", "Products with photo, unit and price"],
  ["/admin/import", "Import a menu", "Paste or upload a whole menu at once"],
  ["/admin/areas", "Areas", "Delivery area list"],
  ["/admin/toles", "Toles", "Streets and toles customers can pick"],
  ["/admin/offers", "Offers", "Deals and promo codes"],
  ["/admin/closures", "Holiday closures", "Days when orders are closed"],
  ["/admin/settings", "Settings", "WhatsApp, hours, pause orders"],
] as const;

export default function AdminHome() {
  return (
    <div className="space-y-5">
      <DashboardStats />
      <QuickEdit />
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-brand-blue">Edit everything else</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {TILES.map(([href, title, sub]) => (
            <Link key={href} href={href}>
              <Card className="hover:border-brand-blue">
                <p className="text-lg font-bold text-brand-blue">{title}</p>
                <p className="text-sm text-slate-600">{sub}</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>
      <OrdersInsights />
      <VisitorInsights />
    </div>
  );
}
