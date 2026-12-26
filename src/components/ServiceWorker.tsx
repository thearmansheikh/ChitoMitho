"use client";

import { useEffect } from "react";

/**
 * Registers the service worker (public/sw.js) — the offline page and the kept static files.
 * Registered a few seconds after the page is up, so it never competes with the page for a weak connection.
 * Nothing happens in development, and a browser without service workers simply carries on.
 */
export default function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const id = window.setTimeout(() => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }, 2500);
    return () => window.clearTimeout(id);
  }, []);
  return null;
}
