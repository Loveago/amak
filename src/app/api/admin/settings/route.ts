import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { GRANDTECH_AFA_SETTING } from "@/lib/grandtech-afa-config";
import { settingsSchema } from "@/lib/validation";
import { recordAudit } from "@/lib/audit";
import { handleRouteError } from "@/lib/api-helpers";

async function readSettings() {
  const settings = await prisma.systemSetting.findMany();
  const map: Record<string, string> = {};
  for (const { key, value } of settings) {
    if (key !== GRANDTECH_AFA_SETTING && key !== "elitnut_api_key" && key !== "grandtech_api_key" && key !== "datahubnet_api_key" && key !== "tskconnect_api_key" && key !== "tskconnect_webhook_secret") {
      map[key] = value;
    }
  }
  map.elitnut_key_configured = String(Boolean(
    settings.find(({ key }) => key === "elitnut_api_key")?.value.trim() || process.env.ELITNUT_API_KEY?.trim()
  ));
  let afaKey = "";
  try {
    const rawAfa = settings.find(({ key }) => key === GRANDTECH_AFA_SETTING)?.value;
    if (rawAfa) afaKey = JSON.parse(rawAfa)?.key || "";
  } catch {}
  map.grandtech_key_configured = String(Boolean(
    settings.find(({ key }) => key === "grandtech_api_key")?.value.trim() || afaKey.trim() || process.env.GRANDAPI_API_KEY?.trim()
  ));
  map.datahubnet_key_configured = String(Boolean(
    settings.find(({ key }) => key === "datahubnet_api_key")?.value.trim() || process.env.DATAHUBNET_API_KEY?.trim()
  ));
  return map;
}

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({ settings: await readSettings() });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const actor = await requireAdmin();
    const body = await request.json();
    const input = settingsSchema.parse(body);

    for (const [key, value] of Object.entries(input)) {
      if (value === undefined) continue;
      const strValue = String(value);
      if ((key === "elitnut_api_key" || key === "grandtech_api_key" || key === "datahubnet_api_key") && !strValue.trim()) continue;
      await prisma.systemSetting.upsert({
        where: { key },
        update: { value: strValue },
        create: { key, value: strValue },
      });
    }

    const auditSafeInput: Record<string, unknown> = { ...input };
    if (typeof auditSafeInput.paystack_secret_key === "string" && auditSafeInput.paystack_secret_key) {
      auditSafeInput.paystack_secret_key = auditSafeInput.paystack_secret_key.length <= 8
        ? "********"
        : `${auditSafeInput.paystack_secret_key.slice(0, 4)}...${auditSafeInput.paystack_secret_key.slice(-4)}`;
    }
    if (typeof auditSafeInput.brevo_api_key === "string" && auditSafeInput.brevo_api_key) {
      auditSafeInput.brevo_api_key = auditSafeInput.brevo_api_key.length <= 8
        ? "********"
        : `${auditSafeInput.brevo_api_key.slice(0, 4)}...${auditSafeInput.brevo_api_key.slice(-4)}`;
    }
    if (typeof auditSafeInput.bigwindata_api_key === "string" && auditSafeInput.bigwindata_api_key) {
      auditSafeInput.bigwindata_api_key = auditSafeInput.bigwindata_api_key.length <= 8
        ? "********"
        : `${auditSafeInput.bigwindata_api_key.slice(0, 4)}...${auditSafeInput.bigwindata_api_key.slice(-4)}`;
    }
    if (auditSafeInput.elitnut_api_key) auditSafeInput.elitnut_api_key = "********";
    if (auditSafeInput.grandtech_api_key) auditSafeInput.grandtech_api_key = "********";
    if (auditSafeInput.datahubnet_api_key) auditSafeInput.datahubnet_api_key = "********";

    await recordAudit({
      userId: actor.id,
      actorLabel: actor.email,
      action: "settings.update",
      target: "settings",
      newValue: JSON.stringify(auditSafeInput),
    });

    return NextResponse.json({ settings: await readSettings() });
  } catch (err) {
    return handleRouteError(err);
  }
}
