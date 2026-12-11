import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { apiError, handleRouteError } from "@/lib/api-helpers";
import { fromPesewas, nextStorefrontSeq, toPesewas } from "@/lib/storefront";

export const dynamic = "force-dynamic";

const withdrawSchema = z.object({
  amount: z.number().finite().positive(),
  network: z.enum(["MTN", "TELECEL", "AIRTELTIGO"]),
  momoNumber: z.string().trim().regex(/^0\d{9}$/, "Enter a valid 10-digit MoMo number starting with 0"),
  accountName: z.string().trim().min(2, "Enter the MoMo account name").max(100),
});

export async function GET() {
  try {
    const user = await requireUser();
    const [rows, minSetting, maxSetting] = await Promise.all([
      prisma.storefrontWithdrawal.findMany({
        where: { userId: user.id },
        orderBy: { requestedAt: "desc" },
        take: 25,
      }),
      prisma.systemSetting.findUnique({ where: { key: "storefront_min_withdrawal" } }),
      prisma.systemSetting.findUnique({ where: { key: "storefront_max_withdrawal" } }),
    ]);

    const minAmount = Math.max(5, Number(minSetting?.value || 50) || 50);
    const maxAmount = Math.max(minAmount, Number(maxSetting?.value || 5000) || 5000);

    return NextResponse.json({
      minAmount,
      maxAmount,
      feeGHS: 1,
      withdrawals: rows.map((w) => ({
        id: w.id,
        reference: w.reference ?? `WD-${String(w.seq).padStart(5, "0")}`,
        amountGHS: fromPesewas(w.amount),
        feeGHS: fromPesewas(w.fee ?? 100),
        netAmountGHS: fromPesewas(w.netAmount ?? Math.max(0, w.amount - (w.fee ?? 100))),
        network: w.network,
        momoNumber: w.momoNumber,
        accountName: w.accountName,
        status: w.status,
        adminNote: w.adminNote,
        requestedAt: w.requestedAt.toISOString(),
        processedAt: w.processedAt?.toISOString() ?? null,
      })),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const input = withdrawSchema.parse(await request.json());

    const [minSetting, maxSetting] = await Promise.all([
      prisma.systemSetting.findUnique({ where: { key: "storefront_min_withdrawal" } }),
      prisma.systemSetting.findUnique({ where: { key: "storefront_max_withdrawal" } }),
    ]);
    const minAmount = Math.max(5, Number(minSetting?.value || 50) || 50);
    const maxAmount = Math.max(minAmount, Number(maxSetting?.value || 5000) || 5000);

    const amountGHS = Math.round(input.amount * 100) / 100;
    if (amountGHS < minAmount) {
      return apiError(400, `Minimum withdrawal is GH₵ ${minAmount.toFixed(2)}`);
    }
    if (amountGHS > maxAmount) {
      return apiError(400, `Maximum withdrawal is GH₵ ${maxAmount.toFixed(2)}`);
    }

    const amountPesewas = toPesewas(amountGHS);
    // 1% MoMo payout fee (min GH₵ 1.00, capped at GH₵ 20.00)
    const feePesewas = Math.min(2000, Math.max(100, Math.round(amountPesewas * 0.01)));
    const netPesewas = Math.max(0, amountPesewas - feePesewas);

    const result = await prisma.$transaction(async (tx) => {
      const [wallet] = await tx.$queryRaw<Array<{ balance: number; status: string }>>`
        SELECT balance, status FROM "User" WHERE id = ${user.id} FOR UPDATE
      `;
      if (!wallet || wallet.status !== "ACTIVE") {
        throw new Error("Account is not active");
      }
      if (Math.round(wallet.balance * 100) < amountPesewas) {
        throw new Error(`Insufficient balance. Available: GH₵ ${wallet.balance.toFixed(2)}`);
      }

      const seq = await nextStorefrontSeq(tx, "storefrontWithdrawal");
      const reference = `WD-${String(seq).padStart(5, "0")}`;

      const updatedUser = await tx.user.update({
        where: { id: user.id },
        data: { balance: { decrement: amountGHS } },
        select: { balance: true },
      });

      await tx.walletTransaction.create({
        data: {
          userId: user.id,
          type: "DEBIT",
          amount: amountGHS,
          status: "APPROVED",
          reference,
          note: `Wallet withdrawal request (${input.network} ${input.momoNumber})`,
        },
      });

      const withdrawal = await tx.storefrontWithdrawal.create({
        data: {
          seq,
          userId: user.id,
          amount: amountPesewas,
          fee: feePesewas,
          netAmount: netPesewas,
          network: input.network,
          momoNumber: input.momoNumber,
          accountName: input.accountName,
          status: "PENDING",
          reference,
          note: "MAIN_WALLET",
        },
      });

      return { withdrawal, newBalance: updatedUser.balance };
    });

    return NextResponse.json({
      success: true,
      reference: result.withdrawal.reference,
      newBalance: result.newBalance,
    });
  } catch (err) {
    if (err instanceof Error && (err.message.startsWith("Insufficient") || err.message === "Account is not active")) {
      return apiError(400, err.message);
    }
    return handleRouteError(err);
  }
}
