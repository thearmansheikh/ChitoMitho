"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { track } from "@/lib/track";

/** Top-level service pages count as opening that category. */
const CATEGORY: Record<string, string> = {
  "/food": "food",
  "/groceries": "grocery",
  "/gifts": "gifts",
  "/liquor": "liquor",
  "/parcel": "parcel",
  "/anything": "anything",
};

/**
 * Counts one page view per page opened (never twice for the same address, which React's dev
 * double-render would otherwise do), and a category_opened when a service page is opened.
 */
export default function TrackVisit() {
  const pathname = usePathname();
  const last = useRef<{ path: string; at: number } | null>(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    const now = Date.now();
    if (last.current && last.current.path === pathname && now - last.current.at < 2000) return;
    last.current = { path: pathname, at: now };
    track("page_view");
    const category = CATEGORY[pathname];
    if (category) track("category_opened", { category });
  }, [pathname]);

  return null;
}
