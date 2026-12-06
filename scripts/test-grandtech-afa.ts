import assert from "node:assert/strict";
import { test } from "node:test";
import { GrandTechAfaClient, GrandTechAfaError } from "../src/lib/provider-apis/grandtech-afa";

const id = "67b80d34-775e-4488-962f-8642629ded2b";
const priceId = "ffa2e89d-872a-46ac-8bcd-564a14094c16";

test("submits a Ghana Card registration and reads authenticated status by provider ID", async (context) => {
  const providerFetch = context.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) =>
    options.method === "POST"
      ? Response.json({ status: true, payload: { afaId: id } }, { status: 201 })
      : Response.json({ status: true, payload: { id, status: "APPROVED" } })
  );
  const client = new GrandTechAfaClient("mock-key");
  const input = {
    fullName: "Example Applicant", phoneNumber: "0241234567", town: "Accra",
    occupation: "Trader", priceId, idNumber: "GHA-123456789-0", idType: "NATIONAL_ID" as const,
  };
  assert.equal((await client.submit(input)).id, id);
  assert.equal((await client.get(id)).status, "APPROVED");
  const [[postUrl, post], [getUrl, get]] = providerFetch.mock.calls.map(({ arguments: args }) => args);
  assert.ok(post && get);
  assert.equal(postUrl, "https://backend.grandtechub.cloud/api/afa");
  assert.equal(getUrl, `https://backend.grandtechub.cloud/api/afa/${id}`);
  assert.deepEqual(JSON.parse(String(post.body)), input);
  assert.deepEqual(get.headers, { "x-api-key": "mock-key", "Content-Type": "application/json" });
  assert.equal(get.body, undefined);
});

test("rejects a mismatched status response and preserves Retry-After on rate limiting", async (context) => {
  const providerFetch = context.mock.method(globalThis, "fetch", async () =>
    Response.json({ status: true, payload: { id: priceId, status: "APPROVED" } })
  );
  const client = new GrandTechAfaClient("mock-key");
  await assert.rejects(client.get(id), /unexpected AFA record/);
  providerFetch.mock.mockImplementation(async () =>
    Response.json({ error: "rate limit" }, { status: 429, headers: { "Retry-After": "180" } })
  );
  await assert.rejects(client.get(id), (error) => error instanceof GrandTechAfaError && error.status === 429 && error.retryAfter === "180");
});

test("fetches the account's AFA price tiers using a read-only request", async (context) => {
  const tiers = [{ id: priceId, name: "Tier 1", amount: 5000 }];
  const providerFetch = context.mock.method(globalThis, "fetch", async (_url: string, _options: RequestInit) =>
    Response.json({ status: true, payload: tiers })
  );
  assert.deepEqual(await new GrandTechAfaClient("mock-key").prices(), tiers);
  const [url, options] = providerFetch.mock.calls[0].arguments;
  assert.equal(url, "https://backend.grandtechub.cloud/api/afa/prices");
  assert.equal(options?.method, "GET");
  assert.deepEqual(options?.headers, { "x-api-key": "mock-key", "Content-Type": "application/json" });
  assert.equal(options?.body, undefined);
});
