export const GRANDTECH_BASE_URL = "https://backend.grandtechub.cloud";
export const GRANDTECH_POLL_INTERVAL_SECONDS = 120;

export type GrandTechNetwork = "MTN" | "TELECEL" | "AIRTELTIGO";

export function grandtechNetwork(network: string): GrandTechNetwork {
  const key = network.trim().toUpperCase();
  if (/^(MTN|YELLO)(?:_|$)/.test(key)) return "MTN";
  if (/^TELECEL(?:_|$)/.test(key)) return "TELECEL";
  if (/^(AT|AIRTELTIGO)(?:_|$)/.test(key)) return "AIRTELTIGO";
  throw new Error("This network is not supported by GrandTech.");
}

export class GrandTechHttpError extends Error {
  constructor(
    public readonly status: number,
    message?: string
  ) {
    super(message || `GrandTech returned HTTP ${status}`);
  }

  get rejected() {
    return this.status >= 400 && this.status < 500 && ![408, 409, 429].includes(this.status);
  }
}

export interface GrandTechPackage {
  id: string;
  size: number | string;
  network?: string;
  type?: string;
  price?: number;
}

const packageCache = new Map<string, { packages: GrandTechPackage[]; cachedAt: number }>();
const PACKAGE_CACHE_TTL_MS = 5 * 60 * 1000;

export class GrandTechClient {
  constructor(private readonly apiKey: string) {}

  private async request(path: string, body?: unknown) {
    const response = await fetch(GRANDTECH_BASE_URL + path, {
      method: body !== undefined ? "POST" : "GET",
      headers: {
        "x-api-key": this.apiKey,
        "Content-Type": "application/json",
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
      redirect: "error",
      cache: "no-store",
    });

    const payload: any = await response.json().catch(() => null);
    if (!response.ok || payload?.status === false || payload?.success === false) {
      const msg = payload?.error || payload?.message;
      throw new GrandTechHttpError(response.status || 502, typeof msg === "string" ? msg : undefined);
    }
    return { payload, statusCode: response.status };
  }

  async balance() {
    return this.request("/api/balance");
  }

  async packages(network: GrandTechNetwork, type: "EXPIRING" | "NON_EXPIRING" = "EXPIRING"): Promise<GrandTechPackage[]> {
    const cacheKey = `${network}:${type}`;
    const cached = packageCache.get(cacheKey);
    if (cached && Date.now() - cached.cachedAt < PACKAGE_CACHE_TTL_MS) {
      return cached.packages;
    }

    const query = new URLSearchParams({ network, type });
    const { payload } = await this.request(`/api/packages?${query}`);
    const list: GrandTechPackage[] = Array.isArray(payload?.payload)
      ? payload.payload
      : Array.isArray(payload?.data)
        ? payload.data
        : [];
    packageCache.set(cacheKey, { packages: list, cachedAt: Date.now() });
    return list;
  }

  async findPackage(network: GrandTechNetwork, gbAmount: number): Promise<GrandTechPackage | null> {
    if (!Number.isFinite(gbAmount) || gbAmount <= 0) return null;
    const variants = [gbAmount, gbAmount * 1024, gbAmount / 1024];

    for (const type of ["EXPIRING", "NON_EXPIRING"] as const) {
      const pkgs = await this.packages(network, type);
      for (const variant of variants) {
        const match = pkgs.find((pkg) => {
          const sizeNum = Number(pkg.size);
          return Number.isFinite(sizeNum) && Math.abs(sizeNum - variant) < 0.01;
        });
        if (match) return { ...match, type: match.type || type };
      }
    }
    return null;
  }

  async submitOrder(network: GrandTechNetwork, phone: string, gbAmount: number) {
    const pkg = await this.findPackage(network, gbAmount);
    if (!pkg) {
      throw new GrandTechHttpError(400, `GrandTech package not found for ${network} (${gbAmount}GB).`);
    }

    const requestBody = {
      packages: [
        {
          packageId: pkg.id,
          size: pkg.size,
          network: pkg.network || network,
          type: pkg.type || "EXPIRING",
          phone,
        },
      ],
    };

    const { payload, statusCode } = await this.request("/api/orders", requestBody);
    const data = payload?.payload ?? payload?.data ?? payload ?? {};
    const orderId: string | undefined =
      data?.orderId ?? data?.id ?? data?.orders?.[0]?.id;

    return { orderId, payload, statusCode, requestBody };
  }

  async getOrder(orderId: string) {
    return this.request(`/api/orders/${encodeURIComponent(orderId)}`);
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
  if (typeof record.status === "string") {
    const direct = normalizeStatus(record.status);
    if (direct) return direct;
  }

  for (const key of ["data", "payload", "order", "result"] as const) {
    const nested = record[key];
    if (nested && typeof nested === "object") {
      const status = grandtechTransactionStatus(nested);
      if (status) return status;
    }
  }

  for (const listKey of ["packages", "savedPackages", "orders", "items"] as const) {
    const list = record[listKey];
    if (Array.isArray(list) && list.length > 0) {
      const status = grandtechTransactionStatus(list[0]);
      if (status) return status;
    }
  }
}
