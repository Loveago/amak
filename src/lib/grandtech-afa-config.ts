import { z } from "zod";
import { prisma } from "./prisma";

export const GRANDTECH_AFA_SETTING = "grandtech_afa_config";
export const grandTechKeySchema = z.string().trim().max(512).regex(/^[\x21-\x7e]*$/);

const savedConfigSchema = z.object({
  key: grandTechKeySchema.min(1),
  priceId: z.string().trim().min(1).optional().default("grandcodes"),
});

export async function readGrandTechAfaSettings() {
  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: [GRANDTECH_AFA_SETTING, "grandtech_api_key"] } },
    select: { key: true, value: true },
  });
  const afaRow = rows.find((r) => r.key === GRANDTECH_AFA_SETTING);
  const gatewayRow = rows.find((r) => r.key === "grandtech_api_key");

  if (afaRow) {
    try {
      const result = savedConfigSchema.safeParse(JSON.parse(afaRow.value));
      if (result.success) return result.data;
    } catch {
      // A malformed setting must not be used to authorize a request.
    }
  }

  const gatewayKey = grandTechKeySchema.safeParse(gatewayRow?.value ?? "");
  if (gatewayKey.success && gatewayKey.data) {
    return { key: gatewayKey.data, priceId: "grandcodes" };
  }

  const key = grandTechKeySchema.safeParse(process.env.GRANDAPI_API_KEY ?? "");
  const priceId = process.env.GRANDAPI_AFA_PRICE_ID?.trim() || "grandcodes";
  return { key: key.success ? key.data : "", priceId };
}

export async function getGrandTechAfaConfig() {
  const config = await readGrandTechAfaSettings();
  return config.key ? { key: config.key, priceId: config.priceId || "grandcodes" } : null;
}
