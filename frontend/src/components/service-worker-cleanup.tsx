"use client";

import { useEffect } from "react";

/**
 * Removes service workers and cache storage left behind by older builds.
 *
 * RentTrack does not currently register a service worker itself, but older
 * builds (built with Serwist) could still be controlling the origin. Those
 * stale workers can serve cached HTML from a previous version, which makes
 * React hydrate the old markup against the new client bundle and throw a
 * hydration mismatch. Unregistering on load and clearing the caches keeps
 * server HTML and client JS on the same version.
 */
export default function ServiceWorkerCleanup() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    let cancelled = false;

    const cleanup = async () => {
      try {
        const registrations =
          await navigator.serviceWorker.getRegistrations();

        if (registrations.length > 0) {
          await Promise.all(registrations.map((reg) => reg.unregister()));
        }

        if ("caches" in window) {
          const cacheNames = await caches.keys();
          await Promise.all(cacheNames.map((name) => caches.delete(name)));
        }

        // If an old worker was controlling this page, reload once so the
        // document is fetched straight from the server instead of the
        // worker's cache.
        if (
          !cancelled &&
          registrations.length > 0 &&
          navigator.serviceWorker.controller
        ) {
          const reloadFlag = "renttrack_sw_cleanup_reloaded";
          if (!sessionStorage.getItem(reloadFlag)) {
            sessionStorage.setItem(reloadFlag, "1");
            window.location.reload();
          }
        }
      } catch {
        // Cleanup is best-effort; never block rendering.
      }
    };

    cleanup();

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
