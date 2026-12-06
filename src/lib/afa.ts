import { prisma } from "./prisma";
import { verifyTransaction } from "./paystack";
import { schedulePaidAfa } from "./grandtech-afa-fulfillment";
import { toPesewas } from "./storefront";

export interface AfaSettings {
  enabled: boolean;
  feeGHS: number;
  feePesewas: number;
}

export async function getAfaSettings(): Promise<AfaSettings> {
  try {
    const rows = await prisma.systemSetting.findMany({
      where: { key: { in: ["afa_enabled", "afa_registration_fee"] } },
    });
    const map: Record<string, string> = {};
    for (const r of rows) map[r.key] = r.value;

    const enabled = map.afa_enabled !== "false";
    const parsedFee = parseFloat(map.afa_registration_fee ?? "11");
    const feeGHS = Number.isFinite(parsedFee) && parsedFee >= 0 ? parsedFee : 11;
    return {
      enabled,
      feeGHS,
      feePesewas: toPesewas(feeGHS),
    };
  } catch {
    return { enabled: true, feeGHS: 11, feePesewas: 1100 };
  }
}

/**
 * Idempotently verifies and settles a Paystack-paid storefront AFA registration,
 * crediting the reseller's storefront wallet with their commission if applicable.
 */
export async function settleStorefrontAfaRegistration(reference: string): Promise<{
  settled: boolean;
  slug?: string;
}> {
  const row = await prisma.afaRegistration.findUnique({
    where: { paymentReference: reference },
    include: { storefront: { select: { id: true, slug: true, userId: true } } },
  });
  if (!row || row.paymentMethod !== "PAYSTACK") return { settled: false };
  const slug = row.storefront?.slug;
  if (row.paymentStatus === "PAID") {
    if (row.grandTechState === "QUEUED") schedulePaidAfa(row.id);
    return { settled: true, slug };
  }
  if (row.paymentStatus !== "PENDING") return { settled: false, slug };

  const verification = await verifyTransaction(reference);
  if (verification.status !== "success" || verification.reference !== reference ||
      verification.currency !== "GHS" || !Number.isInteger(verification.amount) ||
      verification.amount < row.feePesewas) {
    return { settled: false, slug };
  }

  const settled = await prisma.$transaction(async (tx) => {
    const updated = await tx.afaRegistration.updateMany({
      where: { id: row.id, paymentStatus: "PENDING" },
      data: {
        paymentStatus: "PAID",
        ...(row.grandTechPriceId && row.occupation ? {
          grandTechState: "QUEUED",
          grandTechCheckAt: new Date(),
        } : {}),
      },
    });
    if (!updated.count) {
      const current = await tx.afaRegistration.findUnique({ where: { id: row.id }, select: { paymentStatus: true } });
      return current?.paymentStatus === "PAID";
    }
    if (!row.storefront || row.commissionPesewas <= 0) return true;

    const wallet = await tx.storefrontWallet.upsert({
      where: { userId: row.storefront.userId },
      create: { userId: row.storefront.userId, balance: row.commissionPesewas },
      update: { balance: { increment: row.commissionPesewas } },
    });
    await tx.storefrontWalletTransaction.create({
      data: {
        walletId: wallet.id,
        type: "COMMISSION",
        amount: row.commissionPesewas,
        balanceBefore: wallet.balance - row.commissionPesewas,
        balanceAfter: wallet.balance,
        reference,
        description: "Storefront AFA commission",
      },
    });
    return true;
  });

  if (settled && row.grandTechPriceId) schedulePaidAfa(row.id);
  return { settled, slug };
}
