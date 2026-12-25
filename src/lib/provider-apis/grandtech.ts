export const GRANDTECH_BASE_URL = "https://grandcoders.net/api/apps/6a7662b431db147eef96232e/functions/agentApi";
export const GRANDTECH_POLL_INTERVAL_SECONDS = 120;

export type GrandTechNetwork = "MTN" | "Telecel" | "AirtelTigo";

export function grandtechNetwork(network: string): GrandTechNetwork {
  const key = network.trim().toUpperCase();
  if (/^(MTN|YELLO)(?:_|$)/.test(key)) return "MTN";
  if (/^TELECEL(?:_|$)/.test(key)) return "Telecel";
  if (/^(AT|AIRTELTIGO)(?:_|$)/.test(key)) return "AirtelTigo";
  throw new Error("This network is not supported by GrandCodes.");
}

export class GrandTechHttpError extends Error {
  constructor(
    public readonly status: number,
    message?: string
  ) {
    super(message || `GrandCodes returned HTTP ${status}`);
  }

  get rejected() {
    return this.status >= 400 && this.status < 500 && ![408, 409, 429].includes(this.status);
  }
}

export interface GrandTechPackage {
  id: string;
  name?: string;
  size: number | string;
  network?: string;
  type?: string;
  price?: number;
}

const packageCache = new Map<string, { packages: GrandTechPackage[]; cachedAt: number }>();
const PACKAGE_CACHE_TTL_MS = 5 * 60 * 1000;

export class GrandTechClient {
  constructor(private readonly apiKey: string) {}

  private async request(action: string, body: Record<string, unknown> = {}) {
    const response = await fetch(GRANDTECH_BASE_URL, {
      method: "POST",
      headers: {
        "x-api-key": this.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action, ...body }),
      signal: AbortSignal.timeout(15_000),
      redirect: "error",
      cache: "no-store",
    });

    const payload: any = await response.json().catch(() => null);
    if (!response.ok || payload?.ok === false || payload?.status === false || payload?.success === false) {
      const msg = payload?.error || payload?.message;
      throw new GrandTechHttpError(response.status || 502, typeof msg === "string" ? msg : undefined);
    }
    return { payload, statusCode: response.status };
  }

  async balance() {
    return this.request("getBalance");
  }

  async packages(network?: GrandTechNetwork): Promise<GrandTechPackage[]> {
    const cacheKey = network ?? "ALL";
    const cached = packageCache.get(cacheKey);
    if (cached && Date.now() - cached.cachedAt < PACKAGE_CACHE_TTL_MS) {
      return cached.packages;
    }

    const { payload } = await this.request("getPackages");
    const rawList: any[] = Array.isArray(payload?.packages)
      ? payload.packages
      : Array.isArray(payload?.data)
        ? payload.data
        : [];

    const mapped: GrandTechPackage[] = rawList
      .filter((pkg) => !network || String(pkg?.network ?? "").toLowerCase() === network.toLowerCase())
      .map((pkg) => ({
        id: String(pkg?.id ?? ""),
        name: typeof pkg?.name === "string" ? pkg.name : undefined,
        size: pkg?.volume_gb ?? pkg?.size ?? 0,
        network: typeof pkg?.network === "string" ? pkg.network : undefined,
        type: typeof pkg?.validity === "string" ? pkg.validity : undefined,
        price: typeof pkg?.price === "number" ? pkg.price : undefined,
      }));

    packageCache.set(cacheKey, { packages: mapped, cachedAt: Date.now() });
    return mapped;
  }

  async findPackage(network: GrandTechNetwork, gbAmount: number): Promise<GrandTechPackage | null> {
    if (!Number.isFinite(gbAmount) || gbAmount <= 0) return null;
    const pkgs = await this.packages(network);
    const match = pkgs.find((pkg) => {
      const sizeNum = Number(pkg.size);
      return Number.isFinite(sizeNum) && Math.abs(sizeNum - gbAmount) < 0.01;
    });
    return match ?? null;
  }

  async submitOrder(network: GrandTechNetwork, phone: string, gbAmount: number, requestId?: string) {
    const requestBody = {
      request_id: requestId || `abk-${Date.now()}-${phone}`,
      recipientNumber: phone,
      network,
      volumeGb: gbAmount,
    };

    const { payload, statusCode } = await this.request("placeOrder", requestBody);
    const order = payload?.order ?? payload?.data ?? payload ?? {};
    const orderId: string | undefined =
      order?.id ?? order?.code ?? order?.orderId;

    return { orderId, payload, statusCode, requestBody };
  }

  async getOrder(orderId: string) {
    return this.request("getOrderStatus", { orderId });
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

export function grandtechTransactionStatus(payload: unknown): TransactionStatus | undefined {
  if (!payload || typeof payload !== "object") return;
  if (Array.isArray(payload)) {
    for (const entry of payload) {
      const status = grandtechTransactionStatus(entry);
      if (status) return status;
    }
    return;
  }

  const record = payload as Record<string, unknown>;

  for (const key of ["order", "data", "payload", "result"] as const) {
    const nested = record[key];
    if (nested && typeof nested === "object") {
      const status = grandtechTransactionStatus(nested);
      if (status) return status;
    }
  }

  if (typeof record.status === "string") {
    const direct = normalizeStatus(record.status);
    if (direct) return direct;
  }

  for (const listKey of ["packages", "savedPackages", "orders", "items"] as const) {
    const list = record[listKey];
    if (Array.isArray(list) && list.length > 0) {
      const status = grandtechTransactionStatus(list[0]);
      if (status) return status;
    }
  }
}
