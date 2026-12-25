import { randomUUID } from "node:crypto";
import { prisma } from "../prisma";
import { changeOrderStatus } from "../orders";
import { normalizeGhanaPhoneNumber } from "@/lib/phone-utils";
import { recordOrderApiLog } from "../order-api-logs";
import {
  ElitnutClient, ElitnutHttpError, ELITNUT_BASE_URL, ELITNUT_POLL_INTERVAL_SECONDS,
  elitnutNetwork, elitnutTransactionStatus, type ElitnutTransaction,
} from "./elitnut";
import {
  GrandTechClient, GrandTechHttpError, GRANDTECH_BASE_URL, GRANDTECH_POLL_INTERVAL_SECONDS,
  grandtechNetwork, grandtechTransactionStatus, type GrandTechNetwork,
} from "./grandtech";
import {
  DataHubNetClient, DataHubNetHttpError, DATAHUBNET_BASE_URL, DATAHUBNET_POLL_INTERVAL_SECONDS,
  datahubnetNetwork, datahubnetTransactionStatus, type DataHubNetNetwork,
} from "./datahubnet";
import { GRANDTECH_AFA_SETTING } from "../grandtech-afa-config";
import type { ProviderRoutingConfig, ProviderType, ProviderDispatchResult, ElitnutConfig, GrandTechConfig, DataHubNetConfig } from "./types";

/**
 * Standard Ghanaian network keys supported in routing
 */
export const SUPPORTED_ROUTING_NETWORKS = [
  "MTN",
  "MTN_XPRESS",
  "TELECEL",
  "AIRTELTIGO_ISHARE",
  "AIRTELTIGO_BIGTIME",
] as const;

function normalizeRouteProvider(raw: string): ProviderType {
  const val = raw.trim().toUpperCase();
  if (val === "MANUAL") return "MANUAL";
  if (val === "GRANDTECH" || val === "GRANDAPI") return "GRANDTECH";
  if (val === "DATAHUBNET") return "DATAHUBNET";
  return "ELITNUT";
}

function readAfaKeyFallback(rawAfaJson: string | undefined): string {
  if (!rawAfaJson) return "";
  try {
    const parsed = JSON.parse(rawAfaJson);
    return typeof parsed?.key === "string" ? parsed.key.trim() : "";
  } catch {
    return "";
  }
}

/**
 * Reads provider routing configuration from system settings
 */
export async function getProviderRoutingConfig(): Promise<ProviderRoutingConfig> {
  const settings = await prisma.systemSetting.findMany();
  const map = new Map<string, string>();
  for (const s of settings) map.set(s.key, s.value);

  const getVal = (key: string, fallback = "") => map.get(key) ?? fallback;

  const networkRoutes: Record<string, ProviderType> = {};
  for (const net of SUPPORTED_ROUTING_NETWORKS) {
    const rawVal = getVal(`provider_route_${net}`, "ELITNUT");
    networkRoutes[net] = normalizeRouteProvider(rawVal);
  }

  // Also include any dynamically saved routes for custom categories
  for (const [key, val] of map.entries()) {
    if (key.startsWith("provider_route_")) {
      const net = key.replace("provider_route_", "").toUpperCase();
      if (!networkRoutes[net]) {
        networkRoutes[net] = normalizeRouteProvider(val);
      }
    }
  }

  const defaultProvider = normalizeRouteProvider(getVal("provider_routing_default", "ELITNUT"));
  const grandtechKey =
    getVal("grandtech_api_key").trim() ||
    readAfaKeyFallback(map.get(GRANDTECH_AFA_SETTING)) ||
    (process.env.GRANDAPI_API_KEY || "").trim();

  return {
    enabled: getVal("provider_routing_enabled", "true") === "true",
    defaultProvider,
    autoDispatch: getVal("provider_routing_auto_dispatch", "true") === "true",
    networkRoutes,
    elitnut: {
      enabled: getVal("elitnut_enabled", "true") === "true",
      apiKey: (getVal("elitnut_api_key").trim() || process.env.ELITNUT_API_KEY || "").trim(),
    },
    grandtech: {
      enabled: getVal("grandtech_enabled", "true") === "true",
      apiKey: grandtechKey,
    },
    datahubnet: {
      enabled: getVal("datahubnet_enabled", "true") === "true",
      apiKey: (getVal("datahubnet_api_key").trim() || process.env.DATAHUBNET_API_KEY || "").trim(),
    },
  };
}

/**
 * Check if Elitnut integration is configured with an active API key
 */
export function isElitnutActive(elitnut: ElitnutConfig): boolean {
  return elitnut.enabled && Boolean(elitnut.apiKey && elitnut.apiKey.trim().length > 0);
}

/**
 * Check if GrandTech integration is configured with an active API key
 */
export function isGrandTechActive(grandtech: GrandTechConfig): boolean {
  return grandtech.enabled && Boolean(grandtech.apiKey && grandtech.apiKey.trim().length > 0);
}

/**
 * Check if DataHubNet integration is configured with an active API key
 */
export function isDataHubNetActive(datahubnet: DataHubNetConfig): boolean {
  return datahubnet.enabled && Boolean(datahubnet.apiKey && datahubnet.apiKey.trim().length > 0);
}

/**
 * Determines whether auto-dispatch should trigger on order creation.
 * If provider routing master switch is disabled, returns false.
 */
export function shouldAutoDispatch(config: ProviderRoutingConfig): boolean {
  if (!config.enabled) {
    return false;
  }
  return config.autoDispatch || isElitnutActive(config.elitnut) || isGrandTechActive(config.grandtech) || isDataHubNetActive(config.datahubnet);
}

/**
 * Determine which provider serves a given network
 */
export async function getProviderForNetwork(
  network: string,
  packageNameOrType?: string | null
): Promise<ProviderType> {
  const config = await getProviderRoutingConfig();

  // If general provider routing is disabled, all orders remain strictly MANUAL
  if (!config.enabled) {
    return "MANUAL";
  }

  const net = (network || "").trim().toUpperCase();
  const sub = (packageNameOrType || "").trim().toUpperCase();

  // 1. Check for specific subtype matching
  if (net === "MTN" && (sub.includes("XPRESS") || net.includes("XPRESS"))) {
    if (config.networkRoutes["MTN_XPRESS"]) return config.networkRoutes["MTN_XPRESS"];
  }

  if (
    net === "AIRTELTIGO_BIGTIME" ||
    net === "AT_BIGTIME" ||
    net.includes("BIGTIME") ||
    sub.includes("BIGTIME") ||
    sub.includes("BIG TIME")
  ) {
    if (config.networkRoutes["AIRTELTIGO_BIGTIME"]) {
      return config.networkRoutes["AIRTELTIGO_BIGTIME"];
    }
  }

  if (
    net === "AIRTELTIGO_ISHARE" ||
    net === "AT_ISHARE" ||
    net.includes("ISHARE") ||
    sub.includes("ISHARE") ||
    sub.includes("I-SHARE")
  ) {
    if (config.networkRoutes["AIRTELTIGO_ISHARE"]) {
      return config.networkRoutes["AIRTELTIGO_ISHARE"];
    }
  }

  if (net === "AIRTELTIGO" || net === "AT") {
    if (config.networkRoutes["AIRTELTIGO"]) return config.networkRoutes["AIRTELTIGO"];
    if (config.networkRoutes["AIRTELTIGO_ISHARE"]) return config.networkRoutes["AIRTELTIGO_ISHARE"];
    if (config.networkRoutes["AIRTELTIGO_BIGTIME"]) return config.networkRoutes["AIRTELTIGO_BIGTIME"];
  }

  // 2. Direct network key match
  if (config.networkRoutes[net]) {
    return config.networkRoutes[net];
  }

  // 3. Normalized prefix fallback
  for (const base of ["MTN", "TELECEL"]) {
    if (net.startsWith(base) && config.networkRoutes[base]) {
      return config.networkRoutes[base];
    }
  }

  // 4. Configured default provider fallback
  if (config.defaultProvider && config.defaultProvider !== "MANUAL") {
    return config.defaultProvider;
  }

  // 5. Fallback: If Elitnut is active, return ELITNUT; else MANUAL
  if (isElitnutActive(config.elitnut)) {
    return "ELITNUT";
  }

  return "MANUAL";
}

/**
 * Dispatch an individual order to its assigned API provider
 */
export async function dispatchOrder(
  orderId: number,
  options: { force?: boolean } = {}
): Promise<ProviderDispatchResult> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { dataPackage: true },
  });

  if (!order) {
    return { success: false, provider: "MANUAL", error: "Order not found" };
  }

  if (order.status !== "PENDING" && !options.force) {
    return {
      success: true,
      provider: "MANUAL",
      status: order.status,
      error: `Order is already in ${order.status} status`,
    };
  }

  // Sandbox test orders must NEVER be sent to live network providers
  if (order.isSandbox) {
    return {
      success: true,
      provider: "MANUAL",
      status: order.status,
      error: "Sandbox test order is isolated from live provider routing.",
    };
  }

  if (order.providerReference) {
    const existingProvider: ProviderType = order.providerReference.startsWith("ELITNUT:")
      ? "ELITNUT"
      : order.providerReference.startsWith("GRANDTECH:")
        ? "GRANDTECH"
        : order.providerReference.startsWith("DATAHUBNET:")
          ? "DATAHUBNET"
          : "MANUAL";
    return {
      success: true,
      provider: existingProvider,
      status: order.status,
      error: `Order already dispatched to provider (${order.providerReference})`,
    };
  }

  const config = await getProviderRoutingConfig();

  // If master routing switch is disabled, enforce strict manual export mode
  if (!config.enabled) {
    return {
      success: true,
      provider: "MANUAL",
      error: "Provider routing is currently disabled. Order remains in PENDING for manual export.",
    };
  }

  const provider = await getProviderForNetwork(
    order.network,
    order.dataPackage?.name || order.dataPackage?.description
  );

  if (provider === "MANUAL") {
    return {
      success: true,
      provider: "MANUAL",
      status: "PENDING",
    };
  }

  if (provider === "GRANDTECH") {
    if (!isGrandTechActive(config.grandtech)) {
      return { success: false, provider, error: "GrandCodes is disabled or missing its API key." };
    }

    let gtNetwork: GrandTechNetwork;
    let phone: string;
    try {
      phone = normalizeGhanaPhoneNumber(order.phoneNumber);
      if (!/^0\d{9}$/.test(phone) || !Number.isFinite(order.gbAmount) || order.gbAmount <= 0) {
        throw new Error("GrandCodes requires a valid Ghanaian number and a positive package size.");
      }
      gtNetwork = grandtechNetwork(order.network);
    } catch (error) {
      return { success: false, provider, error: (error as Error).message };
    }

    const tempRef = `GRANDTECH:PENDING:${randomUUID()}`;
    const reserved = await prisma.order.updateMany({
      where: { id: order.id, status: order.status, providerReference: null, exportBatchId: null, isSandbox: false },
      data: { provider, providerReference: tempRef, failureReason: null },
    });
    if (!reserved.count) return { success: false, provider, error: "Order cannot be dispatched again." };

    const client = new GrandTechClient(config.grandtech.apiKey);
    const start = Date.now();
    try {
      const result = await client.submitOrder(gtNetwork, phone, order.gbAmount, `abk-ord-${order.id}`);
      const finalRef = result.orderId ? `GRANDTECH:${result.orderId}` : tempRef;
      await prisma.order.updateMany({
        where: { id: order.id, providerReference: tempRef },
        data: { providerReference: finalRef },
      });
      await changeOrderStatus(
        orderId,
        "PROCESSING",
        "Submitted for delivery",
        { id: "system", label: "Automated Gateway" },
        { expectedStatus: order.status, force: true }
      );
      await recordOrderApiLog({
        orderId,
        provider,
        providerReference: finalRef,
        action: "SUBMIT_ORDER",
        endpoint: GRANDTECH_BASE_URL,
        method: "POST",
        requestPayload: result.requestBody,
        responsePayload: result.payload,
        statusCode: result.statusCode,
        success: true,
        durationMs: Date.now() - start,
      });
      return { success: true, provider, providerReference: finalRef, status: "PROCESSING" };
    } catch (error) {
      const rejected = error instanceof GrandTechHttpError && error.rejected;
      const message = rejected ? (error.message || "Delivery request was rejected.") : "Submission unconfirmed. Awaiting delivery status.";
      await prisma.order.updateMany({
        where: { id: order.id, providerReference: tempRef, status: order.status },
        data: { failureReason: message, ...(rejected ? { providerReference: null } : {}) },
      });
      await recordOrderApiLog({
        orderId,
        provider,
        providerReference: tempRef,
        action: "SUBMIT_ORDER",
        endpoint: GRANDTECH_BASE_URL,
        method: "POST",
        requestPayload: { action: "placeOrder", request_id: `abk-ord-${order.id}`, network: gtNetwork, recipientNumber: phone, volumeGb: order.gbAmount },
        statusCode: error instanceof GrandTechHttpError ? error.status : undefined,
        success: false,
        errorMessage: error instanceof Error ? error.message : message,
        durationMs: Date.now() - start,
      });
      return rejected
        ? { success: false, provider, error: message }
        : { success: true, provider, providerReference: tempRef, status: order.status };
    }
  }

  if (provider === "DATAHUBNET") {
    if (!isDataHubNetActive(config.datahubnet)) {
      return { success: false, provider, error: "DataHubNet is disabled or missing its API key." };
    }

    let dhNetwork: DataHubNetNetwork;
    let phone: string;
    try {
      phone = normalizeGhanaPhoneNumber(order.phoneNumber);
      if (!/^0\d{9}$/.test(phone) || !Number.isFinite(order.gbAmount) || order.gbAmount <= 0) {
        throw new Error("DataHubNet requires a valid Ghanaian number and a positive package size.");
      }
      dhNetwork = datahubnetNetwork(order.network, order.dataPackage?.name || order.dataPackage?.description);
    } catch (error) {
      return { success: false, provider, error: (error as Error).message };
    }

    const tempRef = `DATAHUBNET:PENDING:${randomUUID()}`;
    const reserved = await prisma.order.updateMany({
      where: { id: order.id, status: order.status, providerReference: null, exportBatchId: null, isSandbox: false },
      data: { provider, providerReference: tempRef, failureReason: null },
    });
    if (!reserved.count) return { success: false, provider, error: "Order cannot be dispatched again." };

    const client = new DataHubNetClient(config.datahubnet.apiKey);
    const start = Date.now();
    const orderRef = `abk-ord-${order.id}`;
    try {
      const result = await client.submitOrder(dhNetwork, phone, order.gbAmount, orderRef);
      const finalRef = `DATAHUBNET:${result.reference}`;
      await prisma.order.updateMany({
        where: { id: order.id, providerReference: tempRef },
        data: { providerReference: finalRef },
      });
      await changeOrderStatus(
        orderId,
        "PROCESSING",
        "Submitted for delivery",
        { id: "system", label: "Automated Gateway" },
        { expectedStatus: order.status, force: true }
      );
      await recordOrderApiLog({
        orderId,
        provider,
        providerReference: finalRef,
        action: "SUBMIT_ORDER",
        endpoint: `${DATAHUBNET_BASE_URL}/api/v1/placeOrder/`,
        method: "POST",
        requestPayload: result.requestBody,
        responsePayload: result.payload,
        statusCode: result.statusCode,
        success: true,
        durationMs: Date.now() - start,
      });
      return { success: true, provider, providerReference: finalRef, status: "PROCESSING" };
    } catch (error) {
      const rejected = error instanceof DataHubNetHttpError && error.rejected;
      const message = rejected ? (error.message || "Delivery request was rejected.") : "Submission unconfirmed. Awaiting delivery status.";
      await prisma.order.updateMany({
        where: { id: order.id, providerReference: tempRef, status: order.status },
        data: { failureReason: message, ...(rejected ? { providerReference: null } : {}) },
      });
      await recordOrderApiLog({
        orderId,
        provider,
        providerReference: tempRef,
        action: "SUBMIT_ORDER",
        endpoint: `${DATAHUBNET_BASE_URL}/api/v1/placeOrder/`,
        method: "POST",
        requestPayload: { phone, network: dhNetwork, capacity: order.gbAmount, reference: orderRef },
        statusCode: error instanceof DataHubNetHttpError ? error.status : undefined,
        success: false,
        errorMessage: error instanceof Error ? error.message : message,
        durationMs: Date.now() - start,
      });
      return rejected
        ? { success: false, provider, error: message }
        : { success: true, provider, providerReference: tempRef, status: order.status };
    }
  }

  if (provider !== "ELITNUT" || !isElitnutActive(config.elitnut)) {
    return { success: false, provider, error: "Elitnut is disabled or missing its API key." };
  }

  const reference = `amak-${randomUUID()}`;
  const providerReference = `ELITNUT:${reference}`;
  const packageMb = Math.round(order.gbAmount * 1000);
  let transaction: ElitnutTransaction;
  try {
    const number = normalizeGhanaPhoneNumber(order.phoneNumber);
    if (!/^0\d{9}$/.test(number) || !Number.isSafeInteger(packageMb) || packageMb <= 0) {
      throw new Error("Elitnut requires a valid Ghanaian number and a positive package size.");
    }
    transaction = { network: elitnutNetwork(order.network), number, reference, package: packageMb };
  } catch (error) {
    return { success: false, provider, error: (error as Error).message };
  }

  // Reserve the reference before sending to prevent concurrent submissions and
  // allow lookup by reference if the connection drops after Elitnut accepts it.
  const reserved = await prisma.order.updateMany({
    where: { id: order.id, status: order.status, providerReference: null, exportBatchId: null, isSandbox: false },
    data: { provider, providerReference, failureReason: null },
  });
  if (!reserved.count) return { success: false, provider, error: "Order cannot be dispatched again." };

  const client = new ElitnutClient(config.elitnut.apiKey);
  const start = Date.now();
  let result: Awaited<ReturnType<ElitnutClient["submit"]>>;
  try {
    result = await client.submit(transaction);
  } catch (error) {
    const rejected = error instanceof ElitnutHttpError && error.rejected;
    const message = rejected ? "Delivery request was rejected." : "Submission unconfirmed. Awaiting delivery status.";
    await prisma.order.updateMany({
      where: { id: order.id, providerReference, status: order.status },
      data: { failureReason: message, ...(rejected ? { providerReference: null } : {}) },
    });
    await recordOrderApiLog({
      orderId, provider, providerReference, action: "SUBMIT_ORDER",
      endpoint: `${ELITNUT_BASE_URL}/api_init`, method: "POST",
      requestPayload: transaction, statusCode: error instanceof ElitnutHttpError ? error.status : undefined,
      success: false, errorMessage: error instanceof Error ? error.message : message, durationMs: Date.now() - start,
    });
    return rejected
      ? { success: false, provider, error: message }
      : { success: true, provider, providerReference, status: order.status };
  }

  await changeOrderStatus(orderId, "PROCESSING", "Submitted for delivery", { id: "system", label: "Automated Gateway" }, { expectedStatus: order.status, force: true });
  await recordOrderApiLog({
    orderId, provider, providerReference, action: "SUBMIT_ORDER",
    endpoint: `${ELITNUT_BASE_URL}/api_init`, method: "POST",
    requestPayload: transaction, responsePayload: result.payload, statusCode: result.statusCode,
    success: true, durationMs: Date.now() - start,
  });
  return { success: true, provider, providerReference, status: "PROCESSING" };
}

/**
 * Normalizes a Ghanaian phone number to its last 9 digits for robust matching across formats
 */
export function normalizePhoneLast9(phone: string | null | undefined): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 9 ? digits.slice(-9) : digits;
}

/** Reconcile a referenced Elitnut transaction without resubmitting it. */
export async function syncElitnutOrder(
  orderIdOrRecord: number | { id: number },
  actorLabel = "Automatic Status Poller",
  options: { forceCheck?: boolean } = {}
): Promise<{ changed: boolean; previousStatus?: string; newStatus?: string; error?: string }> {
  const orderId = typeof orderIdOrRecord === "number" ? orderIdOrRecord : orderIdOrRecord.id;
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order?.providerReference?.startsWith("ELITNUT:") ||
      !["PENDING", "PROCESSING"].includes(order.status)) return { changed: false };

  const cutoff = Date.now() - ELITNUT_POLL_INTERVAL_SECONDS * 1000;
  if (!options.forceCheck && order.updatedAt.getTime() > cutoff) return { changed: false };

  const config = await getProviderRoutingConfig();
  if (!isElitnutActive(config.elitnut)) return { changed: false, error: "Elitnut is not configured." };

  const claimed = await prisma.order.updateMany({
    where: { id: orderId, updatedAt: order.updatedAt, status: order.status, providerReference: order.providerReference },
    data: { updatedAt: new Date() },
  });
  if (!claimed.count) return { changed: false };

  const reference = order.providerReference.slice("ELITNUT:".length);
  const start = Date.now();
  const log = {
    orderId, provider: "ELITNUT", providerReference: order.providerReference,
    action: "SYNC_ORDER", endpoint: `${ELITNUT_BASE_URL}/api_req`, method: "GET",
  };
  try {
    const result = await new ElitnutClient(config.elitnut.apiKey).history(elitnutNetwork(order.network), reference);
    const status = elitnutTransactionStatus(result.payload, reference);
    await recordOrderApiLog({
      ...log, responsePayload: result.payload, statusCode: result.statusCode,
      success: true, durationMs: Date.now() - start,
    });
    if (!status || status === order.status) return { changed: false };

    const { changed } = await changeOrderStatus(
      orderId, status, `Delivery status updated to ${status.toLowerCase()}`,
      { id: "system", label: actorLabel }, { expectedStatus: order.status, force: true }
    );
    return { changed, previousStatus: order.status, newStatus: changed ? status : order.status };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Elitnut status lookup failed.";
    await recordOrderApiLog({
      ...log, statusCode: error instanceof ElitnutHttpError ? error.status : undefined,
      success: false, errorMessage: message, durationMs: Date.now() - start,
    });
    return { changed: false, error: message };
  }
}

/** Reconcile a referenced GrandTech transaction without resubmitting it. */
export async function syncGrandTechOrder(
  orderIdOrRecord: number | { id: number },
  actorLabel = "Automatic Status Poller",
  options: { forceCheck?: boolean } = {}
): Promise<{ changed: boolean; previousStatus?: string; newStatus?: string; error?: string }> {
  const orderId = typeof orderIdOrRecord === "number" ? orderIdOrRecord : orderIdOrRecord.id;
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (
    !order?.providerReference?.startsWith("GRANDTECH:") ||
    order.providerReference.startsWith("GRANDTECH:PENDING:") ||
    !["PENDING", "PROCESSING"].includes(order.status)
  ) {
    return { changed: false };
  }

  const cutoff = Date.now() - GRANDTECH_POLL_INTERVAL_SECONDS * 1000;
  if (!options.forceCheck && order.updatedAt.getTime() > cutoff) return { changed: false };

  const config = await getProviderRoutingConfig();
  if (!isGrandTechActive(config.grandtech)) return { changed: false, error: "GrandCodes is not configured." };

  const claimed = await prisma.order.updateMany({
    where: { id: orderId, updatedAt: order.updatedAt, status: order.status, providerReference: order.providerReference },
    data: { updatedAt: new Date() },
  });
  if (!claimed.count) return { changed: false };

  const remoteId = order.providerReference.slice("GRANDTECH:".length);
  const start = Date.now();
  const log = {
    orderId,
    provider: "GRANDTECH",
    providerReference: order.providerReference,
    action: "SYNC_ORDER",
    endpoint: GRANDTECH_BASE_URL,
    method: "POST",
  };
  try {
    const result = await new GrandTechClient(config.grandtech.apiKey).getOrder(remoteId);
    const status = grandtechTransactionStatus(result.payload);
    await recordOrderApiLog({
      ...log,
      responsePayload: result.payload,
      statusCode: result.statusCode,
      success: true,
      durationMs: Date.now() - start,
    });
    if (!status || status === order.status) return { changed: false };

    const { changed } = await changeOrderStatus(
      orderId,
      status,
      `Delivery status updated to ${status.toLowerCase()}`,
      { id: "system", label: actorLabel },
      { expectedStatus: order.status, force: true }
    );
    return { changed, previousStatus: order.status, newStatus: changed ? status : order.status };
  } catch (error) {
    const message = error instanceof Error ? error.message : "GrandCodes status lookup failed.";
    await recordOrderApiLog({
      ...log,
      statusCode: error instanceof GrandTechHttpError ? error.status : undefined,
      success: false,
      errorMessage: message,
      durationMs: Date.now() - start,
    });
    return { changed: false, error: message };
  }
}

/** Reconcile a referenced DataHubNet transaction without resubmitting it. */
export async function syncDataHubNetOrder(
  orderIdOrRecord: number | { id: number },
  actorLabel = "Automatic Status Poller",
  options: { forceCheck?: boolean } = {}
): Promise<{ changed: boolean; previousStatus?: string; newStatus?: string; error?: string }> {
  const orderId = typeof orderIdOrRecord === "number" ? orderIdOrRecord : orderIdOrRecord.id;
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (
    !order?.providerReference?.startsWith("DATAHUBNET:") ||
    order.providerReference.startsWith("DATAHUBNET:PENDING:") ||
    !["PENDING", "PROCESSING"].includes(order.status)
  ) {
    return { changed: false };
  }

  const cutoff = Date.now() - DATAHUBNET_POLL_INTERVAL_SECONDS * 1000;
  if (!options.forceCheck && order.updatedAt.getTime() > cutoff) return { changed: false };

  const config = await getProviderRoutingConfig();
  if (!isDataHubNetActive(config.datahubnet)) return { changed: false, error: "DataHubNet is not configured." };

  const claimed = await prisma.order.updateMany({
    where: { id: orderId, updatedAt: order.updatedAt, status: order.status, providerReference: order.providerReference },
    data: { updatedAt: new Date() },
  });
  if (!claimed.count) return { changed: false };

  const remoteRef = order.providerReference.slice("DATAHUBNET:".length);
  const start = Date.now();
  const log = {
    orderId,
    provider: "DATAHUBNET",
    providerReference: order.providerReference,
    action: "SYNC_ORDER",
    endpoint: `${DATAHUBNET_BASE_URL}/api/v1/check-status/${encodeURIComponent(remoteRef)}`,
    method: "GET",
  };
  try {
    const result = await new DataHubNetClient(config.datahubnet.apiKey).getOrder(remoteRef);
    const status = datahubnetTransactionStatus(result.payload);
    await recordOrderApiLog({
      ...log,
      responsePayload: result.payload,
      statusCode: result.statusCode,
      success: true,
      durationMs: Date.now() - start,
    });
    if (!status || status === order.status) return { changed: false };

    const { changed } = await changeOrderStatus(
      orderId,
      status,
      `Delivery status updated to ${status.toLowerCase()}`,
      { id: "system", label: actorLabel },
      { expectedStatus: order.status, force: true }
    );
    return { changed, previousStatus: order.status, newStatus: changed ? status : order.status };
  } catch (error) {
    const message = error instanceof Error ? error.message : "DataHubNet status lookup failed.";
    await recordOrderApiLog({
      ...log,
      statusCode: error instanceof DataHubNetHttpError ? error.status : undefined,
      success: false,
      errorMessage: message,
      durationMs: Date.now() - start,
    });
    return { changed: false, error: message };
  }
}

/**
 * Reconciles OrderBatch records, ensuring recipient counts, total GB, total amount,
 * and batch status are strictly accurate based on child orders.
 */
export async function splitMultiDispatchBatches(): Promise<void> {
  try {
    const activeBatches = await prisma.orderBatch.findMany({
      where: {
        status: { in: ["PENDING", "PROCESSING"] },
      },
      include: {
        _count: { select: { orders: true } },
      },
      take: 50,
      orderBy: { createdAt: "desc" },
    });

    for (const b of activeBatches) {
      const actualCount = b._count.orders;
      if (actualCount === 0) {
        await prisma.orderBatch.delete({ where: { id: b.id } }).catch(() => {});
      } else {
        const aggregates = await prisma.order.aggregate({
          where: { batchId: b.id },
          _sum: { gbAmount: true, amount: true },
        });
        const currentGb = aggregates._sum.gbAmount || 0;
        const currentAmt = aggregates._sum.amount || 0;

        if (actualCount !== b.totalRecipients || currentGb !== b.totalGb || currentAmt !== b.totalAmount) {
          await prisma.orderBatch.update({
            where: { id: b.id },
            data: {
              totalRecipients: actualCount,
              totalGb: currentGb,
              totalAmount: currentAmt,
            },
          });
        }
        const { recomputeBatchStatus } = await import("../orders");
        await recomputeBatchStatus(b.id);
      }
    }
  } catch (err) {
    console.error("[splitMultiDispatchBatches] Error:", err);
  }
}

/**
 * Bulk dispatch a list of order IDs according to network routing
 */
export async function dispatchOrdersBatch(orderIds: number[]): Promise<{
  total: number;
  dispatched: number;
  failed: number;
  skippedManual: number;
  results: Array<{ orderId: number; result: ProviderDispatchResult }>;
}> {
  let dispatched = 0;
  let failed = 0;
  let skippedManual = 0;
  const results: Array<{ orderId: number; result: ProviderDispatchResult }> = [];

  for (const id of orderIds) {
    try {
      const result = await dispatchOrder(id);
      results.push({ orderId: id, result });
      if (result.provider === "MANUAL") {
        skippedManual += 1;
      } else if (result.success) {
        dispatched += 1;
      } else {
        failed += 1;
      }
    } catch (err: any) {
      failed += 1;
      results.push({
        orderId: id,
        result: { success: false, provider: "MANUAL", error: err?.message || "Internal error" },
      });
    }
  }

  return {
    total: orderIds.length,
    dispatched,
    failed,
    skippedManual,
    results,
  };
}

/**
 * Backward compatibility stubs for legacy sync calls (no-op)
 */
export async function syncBigwindataOrder(
  _orderIdOrRecord: any,
  _actorLabel = "Legacy Sync",
  _options: any = {}
): Promise<{ changed: boolean; error?: string }> {
  return { changed: false };
}

export async function syncGhconnectOrder(
  _orderIdOrRecord: any,
  _actorLabel = "Legacy Sync",
  _options: any = {}
): Promise<{ changed: boolean; error?: string }> {
  return { changed: false };
}

export async function syncBigwinTelecelOrder(
  _orderIdOrRecord: any,
  _actorLabel = "Legacy Sync",
  _options: any = {}
): Promise<{ changed: boolean; error?: string }> {
  return { changed: false };
}
