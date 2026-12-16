import { STATUS_CLASS, STATUS_LABEL } from "@/lib/ordersAdmin";
import type { OrderStatus } from "@/types/db";

export default function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${STATUS_CLASS[status] ?? "bg-slate-100 text-slate-600 ring-slate-200"}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}
