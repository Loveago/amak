import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { resolveUserWholesalePrice } from "@/lib/orders";

/**
 * Generate a clean, attractive affiliate referral code.
 * e.g. "FELIX482" or "AGENT7192"
 */
export function generateAffiliateCode(name?: string): string {
  let prefix = "AGT";
  if (name) {
    const clean = name.replace(/[^a-zA-Z]/g, "").toUpperCase();
    if (clean.length >= 3) {
      prefix = clean.slice(0, 5);
    }
  }
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}${randomSuffix}`;
}

/**
 * Ensure a user has an affiliate code assigned.
 * If not, generates a unique code and persists it.
 */
export async function ensureUserAffiliateCode(
  userId: string,
  name?: string,
  client: any = prisma
): Promise<string> {
  const existing = await client.user.findUnique({
    where: { id: userId },
    select: { affiliateCode: true, name: true },
  });

  if (existing?.affiliateCode) {
    return existing.affiliateCode;
  }

  let code = generateAffiliateCode(name || existing?.name);
  let isUnique = false;
  let attempts = 0;

  while (!isUnique && attempts < 10) {
    const check = await client.user.findUnique({
      where: { affiliateCode: code },
      select: { id: true },
    });
    if (!check) {
      isUnique = true;
    } else {
      code = generateAffiliateCode(name || existing?.name);
      attempts++;
    }
  }

  await client.user.update({
    where: { id: userId },
    data: { affiliateCode: code },
  });

  return code;
}

const AFFILIATE_LEVELS = 3;

export interface DistributeCommissionInput {
  originOrderId: number;
  userId: string; // The user whose account placed or originated the order
  packageId?: string | null;
  gbAmount: number;
  network: string;
  amount: number; // Wholesale/settlement amount paid by this user
}

/**
 * Distribute cascading affiliate commissions up the referrer hierarchy.
 * Commissions are credited to the separate Affiliate Wallet (affiliateBalance),
 * keeping them isolated from the user's primary operating wallet.
 */
export async function distributeAffiliateCommissions(
  tx: Prisma.TransactionClient,
  input: DistributeCommissionInput
): Promise<Array<{ beneficiaryId: string; amount: number; tierLevel: number }>> {
  if (!input.userId || !Number.isFinite(input.amount) || input.amount <= 0) {
    return [];
  }

  // 1. Resolve package
  let pkg: { id: string; gbAmount: number; network: string; retailPriceGHS?: number | null } | null = null;
  if (input.packageId) {
    pkg = await tx.dataPackage.findUnique({
      where: { id: input.packageId },
      select: { id: true, gbAmount: true, network: true, retailPriceGHS: true },
    });
  }
  if (!pkg && input.network && input.gbAmount) {
    pkg = await tx.dataPackage.findUnique({
      where: {
        network_gbAmount: {
          network: input.network.toUpperCase(),
          gbAmount: input.gbAmount,
        },
      },
      select: { id: true, gbAmount: true, network: true, retailPriceGHS: true },
    });
  }

  if (!pkg) {
    return [];
  }

  // Serialize payout and reversal for this order, including concurrent retries.
  const order = await tx.$queryRaw<Array<{ id: number }>>`
    SELECT id FROM "Order" WHERE id = ${input.originOrderId}
      AND "userId" = ${input.userId} AND NOT "isSandbox"
      AND status NOT IN ('FAILED', 'REFUNDED', 'CANCELLED') FOR UPDATE
  `;
  if (!order.length) return [];

  const existing = await tx.affiliateCommission.findFirst({
    where: { originOrderId: input.originOrderId },
    select: { id: true },
  });
  if (existing) return [];

  const origin = await tx.user.findUnique({
    where: { id: input.userId },
    select: { referredById: true },
  });

  let sponsorId = origin?.referredById;
  const visited = new Set([input.userId]);
  const sponsors: Array<{ id: string; referredById: string | null }> = [];
  while (sponsorId && sponsors.length < AFFILIATE_LEVELS) {
    if (visited.has(sponsorId)) return [];
    const sponsor = await tx.user.findUnique({
      where: { id: sponsorId },
      select: { id: true, referredById: true },
    });
    if (!sponsor) break;
    visited.add(sponsor.id);
    sponsors.push(sponsor);
    sponsorId = sponsor.referredById;
  }
  if (sponsorId && visited.has(sponsorId)) return [];

  const commissions: Array<{ beneficiaryId: string; amount: number; tierLevel: number }> = [];
  let downstreamPrice = Math.round(input.amount * 100);
  for (const [index, sponsor] of sponsors.entries()) {
    const wholesaleCost = await resolveUserWholesalePrice(sponsor.id, pkg, 0, tx);
    if (!Number.isFinite(wholesaleCost) || wholesaleCost <= 0) break;

    const sponsorPrice = Math.round(wholesaleCost * 100);
    const margin = downstreamPrice - sponsorPrice;
    if (margin > 0) {
      const amount = margin / 100;
      const tierLevel = index + 1;
      await tx.affiliateCommission.create({
        data: {
          beneficiaryId: sponsor.id,
          sourceUserId: input.userId,
          originOrderId: input.originOrderId,
          packageId: pkg.id,
          amount,
          subAgentCost: downstreamPrice / 100,
          agentCost: sponsorPrice / 100,
          tierLevel,
          status: "PAID",
        },
      });
      await tx.user.update({
        where: { id: sponsor.id },
        data: { balance: { increment: amount } },
      });
      await tx.walletTransaction.create({
        data: {
          userId: sponsor.id,
          type: "TOPUP",
          amount,
          status: "APPROVED",
          reference: `AFF-COMM-${input.originOrderId}-L${tierLevel}`,
          note: `Affiliate commission (Tier ${tierLevel}) for order #${input.originOrderId}`,
        },
      });
      commissions.push({ beneficiaryId: sponsor.id, amount, tierLevel });
    }

    // A stale downstream price can be below its sponsor's current cost.
    // Never increase the remaining amount available for upstream margins.
    downstreamPrice = Math.min(downstreamPrice, sponsorPrice);
  }

  return commissions;
}

/**
 * Reverse affiliate commissions when an order is cancelled or refunded.
 * Debits from the separate Affiliate Wallet (affiliateBalance).
 */
export async function reverseAffiliateCommissions(
  tx: Prisma.TransactionClient,
  originOrderId: number
): Promise<number> {
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${originOrderId} FOR UPDATE`;

  const commissions = await tx.affiliateCommission.findMany({
    where: { originOrderId, status: "PAID" },
  });

  if (!commissions || commissions.length === 0) return 0;

  let totalReversed = 0;

  for (const c of commissions) {
    // Deduct the credited commission from beneficiary's main wallet balance
    await tx.user.update({
      where: { id: c.beneficiaryId },
      data: { balance: { decrement: c.amount } },
    });
    await tx.walletTransaction.create({
      data: {
        userId: c.beneficiaryId,
        type: "DEBIT",
        amount: c.amount,
        status: "APPROVED",
        reference: `AFF-REV-${originOrderId}-L${c.tierLevel}`,
        note: `Affiliate commission reversed for order #${originOrderId}`,
      },
    });

    // Mark commission as REVERSED
    await tx.affiliateCommission.update({
      where: { id: c.id },
      data: { status: "REVERSED" },
    });

    totalReversed += c.amount;
  }

  return totalReversed;
}

/** Earnings stay in the affiliate balance but cannot fund payouts before the dispute window clears. */
async function getHeldAffiliateBalance(tx: Prisma.TransactionClient, beneficiaryId: string) {
  const setting = await tx.systemSetting.findUnique({
    where: { key: "report_not_received_window_hours" },
    select: { value: true },
  });
  const configuredHours = Number(setting?.value);
  const hours = Number.isFinite(configuredHours) ? Math.max(24, configuredHours) : 24;
  const cutoff = new Date(Math.max(0, Date.now() - hours * 60 * 60 * 1000));
  const held = await tx.affiliateCommission.aggregate({
    where: {
      beneficiaryId, status: "PAID",
      originOrder: {
        OR: [
          { status: { notIn: ["SUCCESS", "COMPLETED"] } },
          { completedAt: { gt: cutoff } },
          { completedAt: null, updatedAt: { gt: cutoff } },
          { deliveryReports: { some: { status: { in: ["OPEN", "UNDER_REVIEW", "INVESTIGATING"] } } } },
        ],
      },
    },
    _sum: { amount: true },
  });
  return Math.round((held._sum.amount ?? 0) * 100) / 100;
}

async function lockAffiliateWallet(tx: Prisma.TransactionClient, userId: string) {
  const [wallet] = await tx.$queryRaw<Array<{ affiliateBalance: number; status: string }>>`
    SELECT "affiliateBalance", status FROM "User" WHERE id = ${userId} FOR UPDATE
  `;
  if (!wallet) throw new Error("User not found.");
  return wallet;
}

/**
 * Fetch overview data for agent's affiliate dashboard.
 */
export async function getAgentAffiliateOverview(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, affiliateCode: true, balance: true, affiliateBalance: true },
  });

  if (!user) throw new Error("User not found");

  const affiliateCode = await ensureUserAffiliateCode(userId, user.name);

  const subAgentSelect = {
    id: true, name: true, email: true, phone: true, createdAt: true,
    _count: { select: { orders: true } },
  } satisfies Prisma.UserSelect;

  const directAgents = await prisma.user.findMany({
    where: { referredById: userId, id: { not: userId } },
    select: subAgentSelect,
    orderBy: { createdAt: "desc" },
  });
  const downline = directAgents.map((agent) => ({ ...agent, tierLevel: 1 }));
  const seen = new Set([userId, ...directAgents.map(({ id }) => id)]);
  let parentIds = directAgents.map(({ id }) => id);
  for (let tierLevel = 2; tierLevel <= AFFILIATE_LEVELS && parentIds.length; tierLevel++) {
    const agents = await prisma.user.findMany({
      where: { referredById: { in: parentIds }, id: { notIn: [...seen] } },
      select: { id: true, name: true, createdAt: true, _count: { select: { orders: true } } },
      orderBy: { createdAt: "desc" },
    });
    parentIds = agents.map(({ id }) => id);
    for (const agent of agents) {
      seen.add(agent.id);
      downline.push({ ...agent, email: "", phone: null, tierLevel });
    }
  }

  // Total commissions earned
  const commissionAgg = await prisma.affiliateCommission.aggregate({
    where: {
      beneficiaryId: userId,
      status: "PAID",
    },
    _sum: { amount: true },
    _count: { id: true },
  });

  // Recent commission transactions
  const recentCommissions = await prisma.affiliateCommission.findMany({
    where: { beneficiaryId: userId },
    include: {
      sourceUser: {
        select: { name: true, email: true },
      },
      originOrder: {
        select: { id: true, network: true, gbAmount: true, createdAt: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 40,
  });

  // Withdrawals history
  const withdrawals = await prisma.affiliateWithdrawal.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  const approvedWithdrawalsAgg = await prisma.affiliateWithdrawal.aggregate({
    where: { userId, status: "APPROVED" },
    _sum: { amount: true },
  });

  const pendingWithdrawal = await prisma.affiliateWithdrawal.findFirst({
    where: { userId, status: "PENDING" },
  });

  const heldAffiliateBalance = await getHeldAffiliateBalance(prisma, userId);
  const availableAffiliateBalance = Math.max(0, Math.round((user.affiliateBalance - heldAffiliateBalance) * 100) / 100);

  return {
    affiliateCode,
    affiliateBalance: user.affiliateBalance ?? 0,
    heldAffiliateBalance,
    availableAffiliateBalance,
    mainBalance: user.balance ?? 0,
    directSubAgentsCount: directAgents.length,
    downlineCount: downline.length,
    totalCommissionsEarned: commissionAgg._sum.amount ?? 0,
    totalCommissionsCount: commissionAgg._count.id ?? 0,
    totalWithdrawn: approvedWithdrawalsAgg._sum.amount ?? 0,
    hasPendingWithdrawal: Boolean(pendingWithdrawal),
    pendingWithdrawalAmount: pendingWithdrawal?.amount ?? 0,
    withdrawals: withdrawals.map((w) => ({
      id: w.id,
      amount: w.amount,
      fee: w.fee,
      netAmount: w.netAmount,
      payoutMethod: w.payoutMethod,
      network: w.network,
      momoNumber: w.momoNumber,
      accountName: w.accountName,
      status: w.status,
      reference: w.reference,
      note: w.note,
      adminNote: w.adminNote,
      createdAt: w.createdAt,
    })),
    subAgents: directAgents.map((sa) => ({
      id: sa.id,
      name: sa.name,
      email: sa.email,
      phone: sa.phone,
      joinedAt: sa.createdAt,
      orderCount: sa._count.orders,
    })),
    downline: downline.map((agent) => ({
      id: agent.id,
      name: agent.name,
      email: agent.email || null,
      phone: agent.phone,
      joinedAt: agent.createdAt,
      orderCount: agent._count.orders,
      tierLevel: agent.tierLevel,
    })),
    recentCommissions: recentCommissions.map((c) => ({
      id: c.id,
      amount: c.amount,
      subAgentCost: c.subAgentCost,
      agentCost: c.agentCost,
      tierLevel: c.tierLevel,
      status: c.status,
      createdAt: c.createdAt,
      sourceUserName: c.sourceUser?.name || "Sub-agent",
      orderId: c.originOrderId,
      network: c.originOrder?.network,
      gbAmount: c.originOrder?.gbAmount,
    })),
  };
}

export interface RequestWithdrawalInput {
  amount: number;
  payoutMethod: "MOMO" | "MAIN_WALLET";
  network?: string;
  momoNumber?: string;
  accountName?: string;
}

/**
 * Handle agent withdrawal request from their separate Affiliate Wallet.
 */
export async function requestAffiliateWithdrawal(
  userId: string,
  input: RequestWithdrawalInput
) {
  const amount = Math.round(input.amount * 100) / 100;
  if (!Number.isSafeInteger(Math.round(input.amount * 100)) || amount <= 0) {
    throw new Error("Invalid withdrawal amount.");
  }

  const minWithdrawal = 5.0; // Minimum 5 GHS
  if (input.payoutMethod !== "MAIN_WALLET" && input.payoutMethod !== "MOMO") {
    throw new Error("Invalid payout method.");
  }
  if (amount < minWithdrawal) {
    throw new Error(`Minimum withdrawal is GHS ${minWithdrawal.toFixed(2)}.`);
  }

  return await prisma.$transaction(async (tx) => {
    const wallet = await lockAffiliateWallet(tx, userId);
    if (wallet.status !== "ACTIVE") throw new Error("Affiliate payouts require an active account.");

    const held = await getHeldAffiliateBalance(tx, userId);
    const available = Math.max(0, Math.round((wallet.affiliateBalance - held) * 100) / 100);
    if (available < amount) {
      throw new Error(`Insufficient cleared affiliate balance. Available: GHS ${available.toFixed(2)}.`);
    }

    if (input.payoutMethod === "MAIN_WALLET") {
      // 1. Instant transfer to main operating wallet:
      // Decrement affiliate balance
      await tx.user.update({
        where: { id: userId },
        data: {
          affiliateBalance: { decrement: amount },
          balance: { increment: amount },
        },
      });

      // 2. Create approved AffiliateWithdrawal record
      const withdrawal = await tx.affiliateWithdrawal.create({
        data: {
          userId,
          amount,
          fee: 0,
          netAmount: amount,
          payoutMethod: "MAIN_WALLET",
          status: "APPROVED",
          reference: `TRF-${randomUUID()}`,
          note: "Instant transfer to main operating balance",
          processedBy: "system",
          processedAt: new Date(),
        },
      });

      // 3. Ledger record for the primary operating wallet
      await tx.walletTransaction.create({
        data: {
          userId,
          type: "TOPUP",
          amount,
          status: "APPROVED",
          reference: `affiliate_trf:${withdrawal.id}`,
          note: `Transfer from Affiliate Wallet (Ref #${withdrawal.reference})`,
        },
      });

      return withdrawal;
    } else {
      // Mobile Money payout request
      if (!input.network || !input.momoNumber || !input.accountName) {
        throw new Error("Network, Mobile Money number, and Account name are required for MoMo payouts.");
      }

      // Check if user has an active pending withdrawal
      const existingPending = await tx.affiliateWithdrawal.findFirst({
        where: { userId, status: "PENDING" },
      });

      if (existingPending) {
        throw new Error("You already have a pending withdrawal awaiting review.");
      }

      // Deduct immediately from affiliate balance into escrow
      await tx.user.update({
        where: { id: userId },
        data: { affiliateBalance: { decrement: amount } },
      });

      const withdrawal = await tx.affiliateWithdrawal.create({
        data: {
          userId,
          amount,
          fee: 0,
          netAmount: amount,
          payoutMethod: "MOMO",
          network: input.network.toUpperCase(),
          momoNumber: input.momoNumber.trim(),
          accountName: input.accountName.trim(),
          status: "PENDING",
          reference: `AFF-WD-${randomUUID()}`,
          note: `MoMo withdrawal request to ${input.network} (${input.momoNumber})`,
        },
      });

      return withdrawal;
    }
  });
}

/**
 * Admin action: Approve MoMo affiliate withdrawal.
 */
export async function approveAffiliateWithdrawal(
  withdrawalId: string,
  adminLabel: string
) {
  return prisma.$transaction(async (tx) => {
    const row = await tx.affiliateWithdrawal.findUnique({ where: { id: withdrawalId } });
    if (!row) throw new Error("Withdrawal request not found.");

    const wallet = await lockAffiliateWallet(tx, row.userId);
    const held = await getHeldAffiliateBalance(tx, row.userId);
    if (wallet.status !== "ACTIVE" || Math.round((wallet.affiliateBalance - held) * 100) < 0) {
      throw new Error("Payout blocked because the affiliate account lacks cleared funds or is inactive.");
    }

    const approved = await tx.affiliateWithdrawal.updateMany({
      where: { id: withdrawalId, status: "PENDING", payoutMethod: "MOMO" },
      data: { status: "APPROVED", processedBy: adminLabel, processedAt: new Date() },
    });
    if (!approved.count) throw new Error("Withdrawal is no longer pending.");
    return tx.affiliateWithdrawal.findUniqueOrThrow({ where: { id: withdrawalId } });
  });
}

/**
 * Admin action: Reject MoMo affiliate withdrawal and refund back to affiliate wallet.
 */
export async function rejectAffiliateWithdrawal(
  withdrawalId: string,
  reason: string,
  adminLabel: string
) {
  return await prisma.$transaction(async (tx) => {
    const row = await tx.affiliateWithdrawal.findUnique({
      where: { id: withdrawalId },
    });

    if (!row) throw new Error("Withdrawal request not found.");
    await lockAffiliateWallet(tx, row.userId);
    const rejected = await tx.affiliateWithdrawal.updateMany({
      where: { id: withdrawalId, status: "PENDING", payoutMethod: "MOMO" },
      data: {
        status: "REJECTED",
        adminNote: reason || "Rejected by administrator",
        processedBy: adminLabel,
        processedAt: new Date(),
      },
    });
    if (!rejected.count) throw new Error("Withdrawal is no longer pending.");

    await tx.user.update({
      where: { id: row.userId },
      data: { affiliateBalance: { increment: row.amount } },
    });
    return tx.affiliateWithdrawal.findUniqueOrThrow({ where: { id: withdrawalId } });
  });
}

/**
 * Fetch the agent's wholesale price sheet and configured sub-agent markup.
 */
export async function getAgentAffiliatePricingSheet(userId: string) {
  const packages = await prisma.dataPackage.findMany({
    where: { active: true },
    orderBy: [{ network: "asc" }, { gbAmount: "asc" }],
  });

  const customPrices = await prisma.affiliatePackagePrice.findMany({
    where: { agentId: userId },
  });

  const priceMap = new Map(customPrices.map((cp) => [cp.packageId, cp.priceGHS]));

  const pricingSheet = await Promise.all(
    packages.map(async (pkg) => {
      // What the agent themselves pays for this package
      const agentCost = await resolveUserWholesalePrice(userId, pkg);
      const configuredPrice = priceMap.get(pkg.id) ?? null;
      const subAgentWholesalePrice = Math.max(configuredPrice ?? agentCost, agentCost);
      const profitMargin = Math.round((subAgentWholesalePrice - agentCost) * 100) / 100;

      return {
        packageId: pkg.id,
        network: pkg.network,
        name: pkg.name,
        gbAmount: pkg.gbAmount,
        retailPriceGHS: pkg.retailPriceGHS,
        agentCost,
        subAgentWholesalePrice,
        profitMargin,
        isCustomized: configuredPrice !== null,
      };
    })
  );

  return pricingSheet;
}

/**
 * Save custom wholesale pricing for direct sub-agents.
 */
export async function saveAgentAffiliatePricingSheet(
  userId: string,
  prices: Array<{ packageId: string; priceGHS: number }>
) {
  const results: any[] = [];

  for (const item of prices) {
    if (!Number.isFinite(item.priceGHS) || !Number.isSafeInteger(Math.round(item.priceGHS * 100))) continue;

    // Verify package exists
    const pkg = await prisma.dataPackage.findUnique({
      where: { id: item.packageId },
    });
    if (!pkg) continue;

    const agentCost = await resolveUserWholesalePrice(userId, pkg);

    // Ensure price is at least agent's wholesale cost to prevent selling at a loss
    const safePrice = Math.max(agentCost, Math.round(item.priceGHS * 100) / 100);

    const upserted = await prisma.affiliatePackagePrice.upsert({
      where: {
        agentId_packageId: {
          agentId: userId,
          packageId: item.packageId,
        },
      },
      update: {
        priceGHS: safePrice,
      },
      create: {
        agentId: userId,
        packageId: item.packageId,
        priceGHS: safePrice,
      },
    });

    results.push(upserted);
  }

  return results;
}
