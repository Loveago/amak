import { after } from "next/server";
import { prisma } from "./prisma";
import {
  GrandTechAfaClient, GrandTechAfaError,
} from "./provider-apis/grandtech-afa";
import { getGrandTechAfaConfig } from "./grandtech-afa-config";

const CHECK_MS = 120_000;
const SUBMISSION_TIMEOUT_MS = 10 * 60_000;

function nextCheck(error?: unknown) {
  let delay = CHECK_MS;
  if (error instanceof GrandTechAfaError && error.retryAfter) {
    const seconds = Number(error.retryAfter);
    const retryAt = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(error.retryAfter) - Date.now();
    if (Number.isFinite(retryAt)) delay = Math.max(delay, retryAt);
  }
  return new Date(Date.now() + delay);
}

function localStatus(status?: "PENDING" | "APPROVED" | "CANCELLED") {
  if (status === "APPROVED") return "COMPLETED";
  if (status === "CANCELLED") return "CANCELLED";
  return "PROCESSING";
}

export function schedulePaidAfa(id: string) {
  after(async () => {
    try {
      await submitPaidAfa(id);
    } catch {
      console.error("GrandTech AFA submission worker failed.");
    }
  });
}

export async function submitPaidAfa(id: string): Promise<void> {
  const config = await getGrandTechAfaConfig();
  if (!config) return;
  const row = await prisma.afaRegistration.findUnique({ where: { id } });
  if (!row?.occupation || !row.grandTechPriceId) return;
  const { occupation, grandTechPriceId } = row;
  const claimed = await prisma.afaRegistration.updateMany({
    where: {
      id, paymentStatus: "PAID", status: "PENDING", grandTechState: "QUEUED",
      grandTechCheckAt: { lte: new Date() }, grandTechPriceId: { not: null },
      occupation: { not: null },
    },
    data: { grandTechState: "SUBMITTING", grandTechCheckAt: new Date(Date.now() + SUBMISSION_TIMEOUT_MS) },
  });
  if (!claimed.count) return;

  let result: Awaited<ReturnType<GrandTechAfaClient["submit"]>>;
  try {
    result = await new GrandTechAfaClient(config.key).submit({
      fullName: row.fullName,
      phoneNumber: row.phone,
      town: row.location,
      occupation,
      priceId: grandTechPriceId,
      idNumber: row.ghanaCard,
      idType: "NATIONAL_ID",
    });
  } catch (error) {
    const rateLimited = error instanceof GrandTechAfaError && error.status === 429;
    const issue = error instanceof GrandTechAfaError
      ? `GrandTech HTTP ${error.status}`
      : "GrandTech submission outcome could not be confirmed";
    await prisma.afaRegistration.updateMany({
      where: { id, grandTechState: "SUBMITTING" },
      data: {
        grandTechState: rateLimited ? "QUEUED" : "REVIEW",
        grandTechIssue: issue,
        grandTechCheckAt: rateLimited ? nextCheck(error) : null,
      },
    });
    return;
  }

  const status = localStatus(result.status);
  await prisma.afaRegistration.updateMany({
    where: { id, grandTechState: "SUBMITTING", status: "PENDING", paymentStatus: "PAID" },
    data: {
      status,
      grandTechAfaId: result.id,
      grandTechState: status === "PROCESSING" ? "SUBMITTED" : "SYNCED",
      grandTechCheckAt: status === "PROCESSING" ? nextCheck() : null,
      grandTechIssue: null,
    },
  });
}

async function checkAfaStatus(id: string, providerId: string, client: GrandTechAfaClient) {
  const where = { id, grandTechAfaId: providerId, paymentStatus: "PAID", status: "PROCESSING", grandTechState: "SUBMITTED" };
  const claimed = await prisma.afaRegistration.updateMany({
    where: { ...where, grandTechCheckAt: { lte: new Date() } },
    data: { grandTechCheckAt: nextCheck() },
  });
  if (!claimed.count) return;
  try {
    const result = await client.get(providerId);
    const status = localStatus(result.status);
    await prisma.afaRegistration.updateMany({
      where,
      data: {
        status,
        grandTechState: status === "PROCESSING" ? "SUBMITTED" : "SYNCED",
        grandTechCheckAt: status === "PROCESSING" ? nextCheck() : null,
        grandTechIssue: null,
      },
    });
  } catch (error) {
    await prisma.afaRegistration.updateMany({
      where,
      data: {
        grandTechCheckAt: nextCheck(error),
        grandTechIssue: error instanceof GrandTechAfaError
          ? `GrandTech status lookup returned HTTP ${error.status}`
          : "GrandTech status lookup could not be confirmed",
      },
    });
  }
}

export async function reconcileGrandTechAfa() {
  const config = await getGrandTechAfaConfig();
  if (!config) return;

  await prisma.afaRegistration.updateMany({
    where: { grandTechState: "SUBMITTING", grandTechCheckAt: { lte: new Date() } },
    data: { grandTechState: "REVIEW", grandTechCheckAt: null, grandTechIssue: "Interrupted GrandTech submission. Verify upstream before resubmitting." },
  });
  const rows = await prisma.afaRegistration.findMany({
    where: {
      paymentStatus: "PAID",
      grandTechCheckAt: { lte: new Date() },
      OR: [
        { status: "PENDING", grandTechState: "QUEUED" },
        { status: "PROCESSING", grandTechState: "SUBMITTED", grandTechAfaId: { not: null } },
      ],
    },
    orderBy: { grandTechCheckAt: "asc" },
    select: { id: true, grandTechAfaId: true },
    take: 25,
  });
  const client = new GrandTechAfaClient(config.key);
  for (const row of rows) {
    if (row.grandTechAfaId) await checkAfaStatus(row.id, row.grandTechAfaId, client);
    else await submitPaidAfa(row.id);
  }
}

export function startGrandTechAfaPoller() {
  const processState = globalThis as typeof globalThis & { grandTechAfaTimer?: NodeJS.Timeout };
  const worker = process.env.pm_id ?? process.env.NODE_APP_INSTANCE ?? "0";
  if (processState.grandTechAfaTimer || worker !== "0") return;

  let running = false;
  processState.grandTechAfaTimer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await reconcileGrandTechAfa();
    } catch {
      console.error("GrandTech AFA reconciliation failed.");
    } finally {
      running = false;
    }
  }, CHECK_MS).unref();
}
