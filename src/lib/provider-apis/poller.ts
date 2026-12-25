import { ELITNUT_POLL_INTERVAL_SECONDS } from "./elitnut";
import { prisma } from "../prisma";
import { syncElitnutOrder, syncGrandTechOrder, syncDataHubNetOrder } from "./router";

/**
 * Self-scheduling background poller for in-flight Elitnut orders.
 * Checks pending and processing orders every 120 seconds.
 * If there is nothing to poll, it skips provider communication.
 */
export function startProviderSyncPoller() {
  if (typeof window !== "undefined") return;

  // In PM2 cluster mode, only instance 0 should run background polling loops
  const instanceId = process.env.NODE_APP_INSTANCE;
  if (instanceId !== undefined && instanceId !== "" && instanceId !== "0") {
    console.log(`[ProviderSyncPoller] Skipping poller initialization on PM2 cluster worker #${instanceId}`);
    return;
  }

  const g = globalThis as any;
  if (g.__providerSyncPollerStarted) {
    return;
  }
  g.__providerSyncPollerStarted = true;

  console.log("[ProviderSyncPoller] Automated background status poller initialized for Elitnut.");

  const poll = async () => {
    try {
      // Respect the background poller switch.
      const setting = await prisma.systemSetting.findUnique({
        where: { key: "provider_sync_poller_enabled" },
      });
      if (setting && setting.value === "false") {
        return;
      }

      const cutoffTime = new Date(Date.now() - ELITNUT_POLL_INTERVAL_SECONDS * 1000);

      // Find in-flight Elitnut orders (PENDING or PROCESSING) and sync their status
      const inFlightElitnutOrders = await prisma.order.findMany({
        where: {
          status: { in: ["PENDING", "PROCESSING"] },
          providerReference: { startsWith: "ELITNUT:" },
          updatedAt: { lte: cutoffTime },
        },
        take: 100,
        orderBy: { updatedAt: "asc" },
      });

      if (inFlightElitnutOrders.length > 0) {
        console.log(`[ProviderSyncPoller] Syncing ${inFlightElitnutOrders.length} in-flight Elitnut order(s)...`);
        for (const order of inFlightElitnutOrders) {
          try {
            await syncElitnutOrder(order, "Automatic Background Poller");
          } catch (err: any) {
            console.error(`[ProviderSyncPoller] Error syncing Elitnut order #${order.id}:`, err?.message || err);
          }
        }
      }

      // Find in-flight GrandTech orders (PENDING or PROCESSING) and sync their status
      const inFlightGrandTechOrders = await prisma.order.findMany({
        where: {
          status: { in: ["PENDING", "PROCESSING"] },
          providerReference: { startsWith: "GRANDTECH:" },
          NOT: { providerReference: { startsWith: "GRANDTECH:PENDING:" } },
          updatedAt: { lte: cutoffTime },
        },
        take: 100,
        orderBy: { updatedAt: "asc" },
      });

      if (inFlightGrandTechOrders.length > 0) {
        console.log(`[ProviderSyncPoller] Syncing ${inFlightGrandTechOrders.length} in-flight GrandTech order(s)...`);
        for (const order of inFlightGrandTechOrders) {
          try {
            await syncGrandTechOrder(order, "Automatic Background Poller");
          } catch (err: any) {
            console.error(`[ProviderSyncPoller] Error syncing GrandTech order #${order.id}:`, err?.message || err);
          }
        }
      }

      // Find in-flight DataHubNet orders (PENDING or PROCESSING) and sync their status
      const inFlightDataHubNetOrders = await prisma.order.findMany({
        where: {
          status: { in: ["PENDING", "PROCESSING"] },
          providerReference: { startsWith: "DATAHUBNET:" },
          NOT: { providerReference: { startsWith: "DATAHUBNET:PENDING:" } },
          updatedAt: { lte: cutoffTime },
        },
        take: 100,
        orderBy: { updatedAt: "asc" },
      });

      if (inFlightDataHubNetOrders.length > 0) {
        console.log(`[ProviderSyncPoller] Syncing ${inFlightDataHubNetOrders.length} in-flight DataHubNet order(s)...`);
        for (const order of inFlightDataHubNetOrders) {
          try {
            await syncDataHubNetOrder(order, "Automatic Background Poller");
          } catch (err: any) {
            console.error(`[ProviderSyncPoller] Error syncing DataHubNet order #${order.id}:`, err?.message || err);
          }
        }
      }

      // Auto-reconcile any pending Paystack wallet top-ups
      try {
        const { reconcilePendingPaystackTopups } = await import("@/lib/paystack");
        await reconcilePendingPaystackTopups(10);
      } catch {
        // Ignore background transient errors
      }

      // Auto-reconcile unsettled / undispatched Paystack storefront orders
      try {
        const { reconcileUnsettledStorefrontOrders } = await import("@/lib/storefront");
        await reconcileUnsettledStorefrontOrders(24);
      } catch {
        // Ignore background transient errors
      }
    } catch {
      // Ignore background transient errors
    }
  };

  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await poll();
    } finally {
      running = false;
    }
  }, ELITNUT_POLL_INTERVAL_SECONDS * 1000).unref();
}
