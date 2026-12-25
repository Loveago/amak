import { z } from "zod";

const BASE_URL = "https://grandcoders.net/api/apps/6a7662b431db147eef96232e/functions/agentApi";

const afaPrice = z.object({ id: z.string().min(1), name: z.string().trim().min(1), amount: z.number().nonnegative() });
export type GrandTechAfaPrice = z.infer<typeof afaPrice>;

export class GrandTechAfaError extends Error {
  constructor(readonly status: number, readonly retryAfter: string | null) {
    super(`GrandCodes AFA returned HTTP ${status}`);
  }
}

export type GrandTechApplicant = {
  fullName: string;
  phoneNumber: string;
  town: string;
  occupation: string;
  priceId: string;
  idNumber: string;
  idType: "NATIONAL_ID";
};

function mapAfaStatus(status?: string): "PENDING" | "APPROVED" | "CANCELLED" {
  switch (status?.trim().toLowerCase()) {
    case "completed":
    case "approved":
      return "APPROVED";
    case "cancelled":
    case "canceled":
    case "failed":
      return "CANCELLED";
    default:
      return "PENDING";
  }
}

export function parseGrandTechAfa(payload: unknown) {
  const result = z.object({
    ok: z.literal(true),
    registration: z.object({
      id: z.string().min(1),
      status: z.string().optional(),
    }),
  }).parse(payload).registration;
  return { id: result.id, status: mapAfaStatus(result.status) };
}

export class GrandTechAfaClient {
  constructor(private readonly key: string) {}

  private async request(action: string, body: Record<string, unknown> = {}): Promise<unknown> {
    const response = await fetch(BASE_URL, {
      method: "POST",
      headers: { "x-api-key": this.key, "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...body }),
      signal: AbortSignal.timeout(12_000),
      redirect: "error",
      cache: "no-store",
    });
    if (!response.ok) throw new GrandTechAfaError(response.status, response.headers.get("Retry-After"));
    const json: any = await response.json().catch(() => null);
    if (!json || json.ok === false) {
      throw new GrandTechAfaError(response.status || 400, response.headers.get("Retry-After"));
    }
    return json;
  }

  async prices(): Promise<GrandTechAfaPrice[]> {
    await this.request("getBalance");
    return [{ id: "grandcodes", name: "GrandCodes AFA (Admin Preset Price)", amount: 0 }];
  }

  async submit(applicant: GrandTechApplicant) {
    const payload = await this.request("submitAfa", {
      name: applicant.fullName,
      phone_number: applicant.phoneNumber,
      id_number: applicant.idNumber,
      town: applicant.town,
      occupation: applicant.occupation,
    });
    return parseGrandTechAfa(payload);
  }

  async get(id: string) {
    const payload = await this.request("listAfa", { limit: 200 });
    const parsed = z.object({
      ok: z.literal(true),
      registrations: z.array(z.object({
        id: z.string().min(1),
        status: z.string().optional(),
      })),
    }).parse(payload);
    const match = parsed.registrations.find((r) => r.id === id);
    if (!match) throw new Error("GrandCodes AFA registration not found.");
    return { id: match.id, status: mapAfaStatus(match.status) };
  }
}
