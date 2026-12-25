export const DATAHUBNET_BASE_URL = "https://www.datahubnet.online";
export const DATAHUBNET_POLL_INTERVAL_SECONDS = 120;

export type DataHubNetNetwork = "mtn" | "telecel" | "ishare" | "bigtime" | "xpress";

export function datahubnetNetwork(
  network: string,
  packageNameOrType?: string | null
): DataHubNetNetwork {
  const key = network.trim().toUpperCase();
  const pkg = (packageNameOrType ?? "").toUpperCase();

  if (key.includes("XPRESS") || pkg.includes("XPRESS")) return "xpress";
  if (/^(MTN|YELLO)(?:_|$)/.test(key)) return "mtn";
  if (/^TELECEL(?:_|$)/.test(key)) return "telecel";
  if (key.includes("BIGTIME") || pkg.includes("BIGTIME")) return "bigtime";
  if (/^(AT|AIRTELTIGO)(?:_|$)/.test(key)) return "ishare";
  throw new Error("This network is not supported by DataHubNet.");
}

export class DataHubNetHttpError extends Error {
  constructor(
    public readonly status: number,
    message?: string
  ) {
    super(message || `DataHubNet returned HTTP ${status}`);
  }

  get rejected() {
    return this.status >= 400 && this.status < 500 && ![408, 409, 429].includes(this.status);
  }
}

function formatAuthHeader(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (/^(Api-Key|Bearer)\s+/i.test(trimmed)) return trimmed;
  return `Api-Key ${trimmed}`;
}

export class DataHubNetClient {
  constructor(private readonly apiKey: string) {}

  private async request(method: "GET" | "POST", path: string, body?: unknown) {
    const response = await fetch(DATAHUBNET_BASE_URL + path, {
      method,
      headers: {
        Authorization: formatAuthHeader(this.apiKey),
        "Content-Type": "application/json",
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
      redirect: "error",
      cache: "no-store",
    });

    const payload: any = await response.json().catch(() => null);
    if (!response.ok || payload?.success === false) {
      const msg = payload?.error || payload?.message || payload?.detail;
      throw new DataHubNetHttpError(response.status || 502, typeof msg === "string" ? msg : undefined);
    }
    return { payload, statusCode: response.status };
  }

  async balance() {
    return this.request("GET", "/api/user/balance/");
  }

  async packages() {
    return this.request("GET", "/api/v1/packages");
  }

  async submitOrder(
    network: DataHubNetNetwork,
    phone: string,
    gbAmount: number,
    reference: string
  ) {
    const requestBody: Record<string, unknown> = {
      phone,
      network,
      capacity: gbAmount,
      reference,
      ...(network === "xpress" ? { express: true } : {}),
    };

    const { payload, statusCode } = await this.request("POST", "/api/v1/placeOrder/", requestBody);
    const remoteRef: string =
      payload?.reference ??
      payload?.data?.reference ??
      payload?.order?.reference ??
      payload?.data?.order?.reference ??
      reference;

    return {
      reference: String(remoteRef),
      payload,
      statusCode,
      requestBody,
    };
  }

  async getOrder(reference: string) {
    return this.request("GET", `/api/v1/check-status/${encodeURIComponent(reference)}`);
  }
}

type TransactionStatus = "SUCCESS" | "FAILED" | "CANCELLED" | "REFUNDED" | "PROCESSING";

function normalizeStatus(value: unknown): TransactionStatus | undefined {
  if (typeof value !== "string") return;
  switch (value.trim().toLowerCase()) {
    case "success":
    case "successful":
    case "complete":
    case "completed":
    case "delivered":
      return "SUCCESS";
    case "failed":
    case "rejected":
      return "FAILED";
    case "cancelled":
    case "canceled":
      return "CANCELLED";
    case "refunded":
      return "REFUNDED";
    case "pending":
    case "processing":
    case "queued":
      return "PROCESSING";
  }
}

export function datahubnetTransactionStatus(payload: unknown): TransactionStatus | undefined {
  if (!payload || typeof payload !== "object") return;
  if (Array.isArray(payload)) {
    for (const entry of payload) {
      const status = datahubnetTransactionStatus(entry);
      if (status) return status;
    }
    return;
  }

  const record = payload as Record<string, unknown>;
  for (const key of ["order", "data", "payload", "result"] as const) {
    const nested = record[key];
    if (nested && typeof nested === "object") {
      const status = datahubnetTransactionStatus(nested);
      if (status) return status;
    }
  }

  if (typeof record.status === "string") {
    const direct = normalizeStatus(record.status);
    if (direct) return direct;
  }
}
