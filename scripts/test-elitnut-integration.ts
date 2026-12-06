import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ElitnutClient,
  ElitnutHttpError,
  ELITNUT_POLL_INTERVAL_SECONDS,
  elitnutNetwork,
  elitnutTransactionStatus,
} from "../src/lib/provider-apis/elitnut";

test("sends the documented Elitnut requests and checks status by network and reference", async (context) => {
  const fetchMock = context.mock.method(globalThis, "fetch", async () =>
    Response.json({ data: [{ reference: "amak/example", delivery_status: "delivered" }] })
  );
  const client = new ElitnutClient("mock-key");
  const reference = "amak/example";
  await client.submit({ network: elitnutNetwork("AIRTELTIGO_BIGTIME"), number: "0570000000", reference, package: 1000 });
  const result = await client.history("AT", reference);

  const [post, get] = fetchMock.mock.calls;
  assert.equal(post.arguments[0], "https://elitnut.com/api_init");
  const postOptions = post.arguments[1] as RequestInit;
  assert.equal(postOptions.method, "POST");
  assert.deepEqual(postOptions.headers, {
    Authorization: "Bearer mock-key",
    "Content-Type": "application/json",
  });
  assert.deepEqual(JSON.parse(String(postOptions.body)), {
    network: "AT", number: "0570000000", reference, package: 1000,
  });
  assert.equal(get.arguments[0], "https://elitnut.com/api_req?network=AT&reference=amak%2Fexample");
  assert.equal((get.arguments[1] as RequestInit).method, "GET");
  assert.equal(elitnutTransactionStatus(result.payload, reference), "SUCCESS");
  assert.equal(ELITNUT_POLL_INTERVAL_SECONDS, 120);
});

test("does not mistake an API acknowledgement or another transaction for delivery", () => {
  assert.equal(elitnutTransactionStatus({ status: "success", message: "API request successful" }, "first"), undefined);
  assert.equal(elitnutTransactionStatus({ transactions: [{ reference: "second", status: "completed" }] }, "first"), undefined);
  assert.equal(elitnutTransactionStatus({ data: [{ reference: "second", status: "completed" }, { reference: "first", status: "pending" }] }, "first"), "PROCESSING");
  assert.equal(elitnutTransactionStatus({ transaction: { reference: "first", order_status: "failed" } }, "first"), "FAILED");
  assert.equal(new ElitnutHttpError(409).rejected, false);
  assert.equal(new ElitnutHttpError(503).rejected, false);
  assert.equal(new ElitnutHttpError(401).rejected, true);
});
