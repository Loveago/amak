export const ELITNUT_BASE_URL = (process.env.ELITNUT_BASE_URL || "https://elitnut.com").replace(/\/+$/, "");
export const ELITNUT_POLL_INTERVAL_SECONDS = 120;

export function elitnutNetwork(network: string): "MTN" | "TELECEL" | "AT" {
  const key = network.trim().toUpperCase();
  if (/^(MTN|YELLO)(?:_|$)/.test(key)) return "MTN";
  if (/^TELECEL(?:_|$)/.test(key)) return "TELECEL";
  if (/^(AT|AIRTELTIGO)(?:_|$)/.test(key)) return "AT";
  throw new Error("This network is not supported by Elitnut.");
}

export type ElitnutTransaction = {
  network: ReturnType<typeof elitnutNetwork>;
  number: string;
  reference: string;
  package: number;
};

export class ElitnutHttpError extends Error {
  constructor(public readonly status: number) {
    super(`Elitnut returned HTTP ${status}`);
  }

  get rejected() {
    return this.status >= 400 && this.status < 500 && ![408, 409, 429].includes(this.status);
  }
}

export class ElitnutClient {
  constructor(private readonly apiKey: string) {}

  private async request(path: string, transaction?: ElitnutTransaction) {
    const response = await fetch(ELITNUT_BASE_URL + path, {
      method: transaction ? "POST" : "GET",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: transaction ? JSON.stringify(transaction) : undefined,
      signal: AbortSignal.timeout(15_000),
      redirect: "error",
      cache: "no-store",
    });
    if (!response.ok) throw new ElitnutHttpError(response.status);
    const payload: unknown = await response.json().catch(() => null);
    return { payload, statusCode: response.status };
  }

  submit(transaction: ElitnutTransaction) {
    return this.request("/api_init", transaction);
  }

  history(network: ElitnutTransaction["network"], reference?: string) {
    const query = new URLSearchParams({ network });
    if (reference) query.set("reference", reference);
    return this.request(`/api_req?${query}`);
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

export function elitnutTransactionStatus(payload: unknown, reference: string): TransactionStatus | undefined {
  if (!payload || typeof payload !== "object") return;
  if (Array.isArray(payload)) {
    for (const entry of payload) {
      if (payload.length > 1 && entry?.reference !== reference) continue;
      const status = elitnutTransactionStatus(entry, reference);
      if (status) return status;
    }
    return;
  }

  const record = payload as Record<string, unknown>;
  if (record.reference != null && record.reference !== reference) return;
  for (const key of ["order", "transaction", "transactions", "data", "result", "payload"]) {
    const status = elitnutTransactionStatus(record[key], reference);
    if (status) return status;
  }

  const explicitStatus = record.order_status ?? record.orderStatus
    ?? record.delivery_status ?? record.deliveryStatus ?? record.transaction_status;
  if (explicitStatus != null) return normalizeStatus(explicitStatus);

  const status = normalizeStatus(record.status ?? record.state);
  // A generic API acknowledgement can also contain status: "success".
  if (status === "SUCCESS" && record.reference !== reference
      && /^(success|successful)$/i.test(String(record.status ?? record.state).trim())) return;
  return status;
}
