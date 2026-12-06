import { z } from "zod";
import { prisma } from "./prisma";

export const GRANDTECH_AFA_SETTING = "grandtech_afa_config";
export const grandTechKeySchema = z.string().trim().max(512).regex(/^[\x21-\x7e]*$/);

const savedConfigSchema = z.object({
  key: grandTechKeySchema.min(1),
  priceId: z.string().uuid(),
});

export async function readGrandTechAfaSettings() {
  const row = await prisma.systemSetting.findUnique({
    where: { key: GRANDTECH_AFA_SETTING },
    select: { value: true },
  });
  if (row) {
    try {
      const result = savedConfigSchema.safeParse(JSON.parse(row.value));
      if (result.success) return result.data;
    } catch {
      // A malformed setting must not be used to authorize a request.
    }
    return { key: "", priceId: "" };
  }

  const key = grandTechKeySchema.safeParse(process.env.GRANDAPI_API_KEY ?? "");
  const priceId = z.string().uuid().safeParse(process.env.GRANDAPI_AFA_PRICE_ID?.trim());
  return { key: key.success ? key.data : "", priceId: priceId.success ? priceId.data : "" };
}

export async function getGrandTechAfaConfig() {
  const config = await readGrandTechAfaSettings();
  return config.key && config.priceId ? config : null;
}
