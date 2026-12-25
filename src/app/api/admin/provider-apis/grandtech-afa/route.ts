import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { apiError, handleRouteError } from "@/lib/api-helpers";
import { recordAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { GRANDTECH_AFA_SETTING, grandTechKeySchema, readGrandTechAfaSettings } from "@/lib/grandtech-afa-config";
import { GrandTechAfaClient, GrandTechAfaError } from "@/lib/provider-apis/grandtech-afa";

const keyInput = z.object({ apiKey: grandTechKeySchema.optional() });
const setupInput = keyInput.extend({ priceId: z.string().trim().min(1).optional() });

function publicSettings(config: { key: string; priceId: string }) {
  return { keyConfigured: Boolean(config.key), priceId: config.priceId };
}

async function pricesFor(key: string) {
  try {
    return { tiers: await new GrandTechAfaClient(key).prices() };
  } catch (error) {
    if (error instanceof GrandTechAfaError) {
      if (error.status === 401 || error.status === 403) {
        return { error: apiError(422, "GrandCodes rejected the API key.") };
      }
      if (error.status === 429) {
        const response = apiError(429, "GrandCodes rate limit reached. Try again shortly.");
        if (error.retryAfter) response.headers.set("Retry-After", error.retryAfter);
        return { error: response };
      }
    }
    return { error: apiError(502, "Could not connect to GrandCodes AFA API.") };
  }
}

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json(publicSettings(await readGrandTechAfaSettings()));
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const { apiKey } = keyInput.parse(await request.json());
    const key = apiKey || (await readGrandTechAfaSettings()).key;
    if (!key) return apiError(400, "Enter a GrandCodes API key to verify.");
    const result = await pricesFor(key);
    if (result.error) return result.error;
    return NextResponse.json({ tiers: result.tiers });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const actor = await requireAdmin();
    const { apiKey, priceId } = setupInput.parse(await request.json());
    const key = apiKey || (await readGrandTechAfaSettings()).key;
    if (!key) return apiError(400, "Enter a GrandCodes API key first.");

    const result = await pricesFor(key);
    if (result.error) return result.error;
    const resolvedPriceId = priceId || result.tiers[0]?.id || "grandcodes";

    const config = { key, priceId: resolvedPriceId };
    const value = JSON.stringify(config);
    await prisma.systemSetting.upsert({
      where: { key: GRANDTECH_AFA_SETTING },
      create: { key: GRANDTECH_AFA_SETTING, value },
      update: { value },
    });
    await recordAudit({
      userId: actor.id,
      actorLabel: actor.email,
      action: "settings.grandtech_afa_update",
      target: "settings",
      newValue: JSON.stringify({ priceId }),
    });
    return NextResponse.json(publicSettings(config));
  } catch (error) {
    return handleRouteError(error);
  }
}
