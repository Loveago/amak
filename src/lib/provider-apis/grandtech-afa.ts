import { z } from "zod";

const BASE_URL = "https://backend.grandtechub.cloud";
const uuid = z.string().uuid();

const afaPrice = z.object({ id: uuid, name: z.string().trim().min(1), amount: z.number().nonnegative() });
export type GrandTechAfaPrice = z.infer<typeof afaPrice>;

export class GrandTechAfaError extends Error {
  constructor(readonly status: number, readonly retryAfter: string | null) {
    super(`GrandTech AFA returned HTTP ${status}`);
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

export function parseGrandTechAfa(payload: unknown) {
  const result = z.object({
    status: z.literal(true),
    payload: z.object({
      id: uuid.optional(),
      afaId: uuid.optional(),
      status: z.enum(["PENDING", "APPROVED", "CANCELLED"]).optional(),
    }),
  }).parse(payload).payload;
  const id = result.afaId ?? result.id;
  if (!id) throw new Error("GrandTech response is missing the AFA request ID.");
  return { id, status: result.status };
}

export class GrandTechAfaClient {
  constructor(private readonly key: string) {}

  private async request(path: string, applicant?: GrandTechApplicant): Promise<unknown> {
    const response = await fetch(`${BASE_URL}/api/afa${path}`, {
      method: applicant ? "POST" : "GET",
      headers: { "x-api-key": this.key, "Content-Type": "application/json" },
      body: applicant ? JSON.stringify(applicant) : undefined,
      signal: AbortSignal.timeout(12_000),
      redirect: "error",
      cache: "no-store",
    });
    if (!response.ok) throw new GrandTechAfaError(response.status, response.headers.get("Retry-After"));
    return response.json();
  }

  async prices(): Promise<GrandTechAfaPrice[]> {
    const response = await this.request("/prices");
    return z.object({ status: z.literal(true), payload: z.array(afaPrice) }).parse(response).payload;
  }

  async submit(applicant: GrandTechApplicant) {
    return parseGrandTechAfa(await this.request("", applicant));
  }

  async get(id: string) {
    const result = parseGrandTechAfa(await this.request(`/${uuid.parse(id)}`));
    if (result.id !== id || !result.status) throw new Error("GrandTech returned an unexpected AFA record.");
    return result;
  }
}
