import * as React from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatGHS } from "@/lib/types";
import {
  Zap,
  ShoppingCart,
  ShieldCheck,
  BarChart3,
  Plus,
  ChevronRight,
  Headphones,
  Wallet,
  CheckCircle2,
  ArrowUpRight,
  Clock,
  RotateCcw,
  XCircle,
  Ban,
  Hourglass,
  TrendingUp,
} from "lucide-react";
import { DashboardSalesChart } from "@/components/dashboard/dashboard-sales-chart";

export const dynamic = "force-dynamic";

function getStatusPillClass(status: string) {
  switch (status) {
    case "SUCCESS":
    case "COMPLETED":
      return "bg-[#15803D]/10 text-[#15803D] dark:bg-[#22C55E]/15 dark:text-[#22C55E] border-[#15803D]/20 dark:border-[#22C55E]/30";
    case "PENDING":
    case "PROCESSING":
      return "bg-[#B45309]/10 text-[#B45309] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] border-[#B45309]/20 dark:border-[#F59E0B]/30";
    case "FAILED":
    case "CANCELLED":
    case "REFUNDED":
      return "bg-[#DC2626]/10 text-[#DC2626] dark:bg-[#EF4444]/15 dark:text-[#EF4444] border-[#DC2626]/20 dark:border-[#EF4444]/30";
    default:
      return "bg-[#e8eee7] text-[#496056] dark:bg-[#1d342a] dark:text-[#a5bdb0] border-[#d9e3da] dark:border-[#2b4539]";
  }
}

function getNetworkAccent(network: string) {
  switch (network) {
    case "MTN":
      return "bg-[#F59E0B]/15 text-[#B45309] dark:text-[#F59E0B] border-[#F59E0B]/30";
    case "TELECEL":
      return "bg-[#DC2626]/10 text-[#DC2626] dark:text-[#EF4444] border-[#DC2626]/25";
    case "AIRTELTIGO":
      return "bg-[#14634d]/10 text-[#14634d] dark:text-[#50c49a] border-[#14634d]/25";
    default:
      return "bg-[#e8eee7] text-[#496056] dark:bg-[#1d342a] dark:text-[#a5bdb0] border-[#d9e3da] dark:border-[#2b4539]";
  }
}

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const orderScope =
    user.role === "ADMIN" || user.role === "MANAGER" ? {} : { userId: user.id };

  const [
    statusGroups,
    userBalance,
    recentOrders,
    popularPackages,
  ] = await Promise.all([
    prisma.order.groupBy({
      by: ["status"],
      where: orderScope,
      _count: { _all: true },
      _sum: { amount: true },
    }),
    user.balance,
    prisma.order.findMany({
      where: orderScope,
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.dataPackage.findMany({
      where: { active: true, network: "MTN" },
      orderBy: { gbAmount: "asc" },
      take: 4,
    }),
  ]);

  const counts: Record<string, number> = {};
  const sums: Record<string, number> = {};
  let totalOrders = 0;
  for (const g of statusGroups) {
    const c = g._count._all;
    counts[g.status] = c;
    sums[g.status] = Number(g._sum.amount || 0);
    totalOrders += c;
  }

  const totalSales = (sums["SUCCESS"] ?? 0) + (sums["COMPLETED"] ?? 0);
  const completedOrders = (counts["SUCCESS"] ?? 0) + (counts["COMPLETED"] ?? 0);
  const processingOrders = counts["PROCESSING"] ?? 0;
  const failedOrders = counts["FAILED"] ?? 0;
  const refundedOrders = counts["REFUNDED"] ?? 0;
  const pendingOrders = counts["PENDING"] ?? 0;
  const cancelledOrders = counts["CANCELLED"] ?? 0;

  return (
    <div className="space-y-5">
      <section className="relative isolate flex flex-col gap-6 overflow-hidden rounded-3xl bg-[#102c24] p-6 text-white sm:p-9 xl:flex-row xl:items-end xl:justify-between">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,#20785e,transparent_68%)]" />
        <div>
          <h1 className="text-3xl font-bold tracking-[-0.04em] sm:text-4xl">
            Welcome back, {user.name || "Partner"}
          </h1>
          <p className="mt-2 max-w-md text-sm text-[#c2decd]">
            Manage bundle orders, review sales and track your wallet.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/dashboard/send"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] hover:bg-[#e8eee7] dark:hover:bg-[#1d342a] px-3 py-2 text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1] transition-colors"
          >
            <ShoppingCart className="h-3.5 w-3.5 text-[#496056] dark:text-[#a5bdb0]" />
            <span>Bulk Order</span>
          </Link>
          <Link
            href="/dashboard/buy-now"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#14634d] hover:bg-[#104c3c] dark:bg-[#50c49a] dark:hover:bg-[#a5dec6] dark:text-[#102c24] px-3.5 py-2 text-xs font-semibold text-white transition-colors"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>Buy Bundle</span>
          </Link>
          <Link
            href="/dashboard/afa"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#f5c76c]/55 bg-[#f5c76c]/10 hover:bg-[#f5c76c]/20 px-3 py-2 text-xs font-semibold text-[#f5c76c] transition-colors"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>MTN AFA</span>
          </Link>
        </div>
      </section>

      {/* ── FINTECH KPI STRIP (8 COMPACT METRICS) ─────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#d9e3da] bg-white p-4 sm:p-5 dark:border-[#2b4539] dark:bg-[#172821] space-y-2">
          <div className="flex items-center justify-between text-[#496056] dark:text-[#a5bdb0]">
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider">Total Sales</span>
            <TrendingUp className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" />
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#12251e] dark:text-[#f0f7f1] truncate">
            {formatGHS(totalSales)}
          </div>
        </div>

        <div className="rounded-2xl border border-[#d9e3da] bg-white p-4 sm:p-5 dark:border-[#2b4539] dark:bg-[#172821] space-y-2">
          <div className="flex items-center justify-between text-[#496056] dark:text-[#a5bdb0]">
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider">Total Orders</span>
            <ShoppingCart className="h-3.5 w-3.5 text-[#14634d] dark:text-[#50c49a]" />
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#12251e] dark:text-[#f0f7f1]">
            {totalOrders.toLocaleString()}
          </div>
        </div>

        <div className="rounded-2xl border border-[#d9e3da] bg-white p-4 sm:p-5 dark:border-[#2b4539] dark:bg-[#172821] space-y-2">
          <div className="flex items-center justify-between text-[#496056] dark:text-[#a5bdb0]">
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider">Delivered</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" />
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#15803D] dark:text-[#22C55E]">
            {completedOrders.toLocaleString()}
          </div>
        </div>

        <div className="rounded-2xl border border-[#d9e3da] bg-white p-4 sm:p-5 dark:border-[#2b4539] dark:bg-[#172821] space-y-2">
          <div className="flex items-center justify-between text-[#496056] dark:text-[#a5bdb0]">
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider">Processing</span>
            <Clock className="h-3.5 w-3.5 text-[#D97706] dark:text-[#F59E0B]" />
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#B45309] dark:text-[#F59E0B]">
            {processingOrders.toLocaleString()}
          </div>
        </div>

        <div className="rounded-2xl border border-[#d9e3da] bg-white p-4 sm:p-5 dark:border-[#2b4539] dark:bg-[#172821] space-y-2">
          <div className="flex items-center justify-between text-[#496056] dark:text-[#a5bdb0]">
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider">Failed</span>
            <XCircle className="h-3.5 w-3.5 text-[#DC2626] dark:text-[#EF4444]" />
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#DC2626] dark:text-[#EF4444]">
            {failedOrders.toLocaleString()}
          </div>
        </div>

        <div className="rounded-2xl border border-[#d9e3da] bg-white p-4 sm:p-5 dark:border-[#2b4539] dark:bg-[#172821] space-y-2">
          <div className="flex items-center justify-between text-[#496056] dark:text-[#a5bdb0]">
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider">Refunded</span>
            <RotateCcw className="h-3.5 w-3.5 text-[#DC2626] dark:text-[#EF4444]" />
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#DC2626] dark:text-[#EF4444]">
            {refundedOrders.toLocaleString()}
          </div>
        </div>

        <div className="rounded-2xl border border-[#d9e3da] bg-white p-4 sm:p-5 dark:border-[#2b4539] dark:bg-[#172821] space-y-2">
          <div className="flex items-center justify-between text-[#496056] dark:text-[#a5bdb0]">
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider">Pending</span>
            <Hourglass className="h-3.5 w-3.5 text-[#D97706] dark:text-[#F59E0B]" />
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#B45309] dark:text-[#F59E0B]">
            {pendingOrders.toLocaleString()}
          </div>
        </div>

        <div className="rounded-2xl border border-[#d9e3da] bg-white p-4 sm:p-5 dark:border-[#2b4539] dark:bg-[#172821] space-y-2">
          <div className="flex items-center justify-between text-[#496056] dark:text-[#a5bdb0]">
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider">Cancelled</span>
            <Ban className="h-3.5 w-3.5 text-[#496056] dark:text-[#a5bdb0]" />
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#496056] dark:text-[#a5bdb0]">
            {cancelledOrders.toLocaleString()}
          </div>
        </div>
      </div>

      {/* ── MAIN 12-COL GRID ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT COLUMN (8 COLS): CHART + RECENT ORDERS + POPULAR BUNDLES */}
        <div className="lg:col-span-8 space-y-5">
          {/* Sales / Dispatch Chart Card */}
          <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] p-5">
            <DashboardSalesChart />
          </div>

          {/* Denser Recent Orders Table */}
          <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d9e3da] dark:border-[#2b4539]">
              <div>
                <h2 className="text-sm font-semibold text-[#12251e] dark:text-[#f0f7f1]">
                  Recent Orders
                </h2>
                <p className="text-[11px] text-[#496056] dark:text-[#a5bdb0]">
                  Latest bundle dispatches and settlement statuses
                </p>
              </div>
              <Link
                href="/dashboard/orders"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#14634d] dark:text-[#50c49a] hover:underline"
              >
                <span>View all</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {recentOrders.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#1d342a]/60 text-[10px] font-semibold uppercase tracking-wider text-[#496056] dark:text-[#a5bdb0]">
                      <th className="py-2.5 px-4">Order</th>
                      <th className="py-2.5 px-3">Recipient</th>
                      <th className="py-2.5 px-3">Network</th>
                      <th className="py-2.5 px-3">Data</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                      <th className="py-2.5 px-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d9e3da] dark:divide-[#2b4539] text-xs">
                    {recentOrders.map((order) => (
                      <tr
                        key={order.id}
                        className="hover:bg-[#f4f7f2] dark:hover:bg-[#1d342a]/50 transition-colors"
                      >
                        <td className="py-2.5 px-4 font-mono tabular-nums text-[11px] text-[#496056] dark:text-[#a5bdb0]">
                          #{order.id}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums font-medium text-[#12251e] dark:text-[#f0f7f1]">
                          {order.phoneNumber}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${getNetworkAccent(order.network)}`}
                          >
                            {order.network}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-[#12251e] dark:text-[#f0f7f1]">
                          {order.gbAmount}GB
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-[#12251e] dark:text-[#f0f7f1]">
                          {formatGHS(order.amount)}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold ${getStatusPillClass(order.status)}`}
                          >
                            {order.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="px-5 py-8 text-center text-xs text-[#496056] dark:text-[#a5bdb0]">
                No orders dispatched yet.{" "}
                <Link
                  href="/dashboard/buy-now"
                  className="font-semibold text-[#14634d] dark:text-[#50c49a] hover:underline"
                >
                  Place your first order
                </Link>
              </div>
            )}
          </div>

          {/* Popular Bundles Row */}
          <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#12251e] dark:text-[#f0f7f1]">
                  Popular MTN Bundles
                </h3>
                <p className="text-[11px] text-[#496056] dark:text-[#a5bdb0]">
                  Fastest-moving data packages
                </p>
              </div>
              <Link
                href="/dashboard/packages"
                className="text-xs font-semibold text-[#14634d] dark:text-[#50c49a] hover:underline flex items-center gap-1"
              >
                <span>All packages</span>
                <span>→</span>
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {popularPackages.length > 0 ? (
                popularPackages.map((pkg) => (
                  <Link
                    key={pkg.id}
                    href={`/dashboard/buy-now?packageId=${pkg.id}&network=${pkg.network}`}
                    className="group rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#1d342a] p-3 flex items-center justify-between hover:border-[#14634d]/50 dark:hover:border-[#50c49a]/50 transition-colors"
                  >
                    <div>
                      <div className="inline-flex items-center rounded-md bg-[#F59E0B]/15 text-[#B45309] dark:text-[#F59E0B] px-1.5 py-0.5 text-[10px] font-mono font-bold">
                        {pkg.gbAmount}GB
                      </div>
                      <div className="text-xs font-mono font-bold tabular-nums text-[#12251e] dark:text-[#f0f7f1] mt-1.5">
                        {formatGHS(pkg.retailPriceGHS ?? 10)}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#496056] dark:text-[#a5bdb0] group-hover:text-[#14634d] dark:group-hover:text-[#50c49a] group-hover:translate-x-0.5 transition-all" />
                  </Link>
                ))
              ) : (
                <>
                  {[
                    { gb: 1, price: "GHS 10.00" },
                    { gb: 2, price: "GHS 20.00" },
                    { gb: 5, price: "GHS 50.00" },
                    { gb: 10, price: "GHS 80.00" },
                  ].map((item) => (
                    <Link
                      key={item.gb}
                      href="/dashboard/buy-now?network=MTN"
                      className="group rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#1d342a] p-3 flex items-center justify-between hover:border-[#14634d]/50 dark:hover:border-[#50c49a]/50 transition-colors"
                    >
                      <div>
                        <div className="inline-flex items-center rounded-md bg-[#F59E0B]/15 text-[#B45309] dark:text-[#F59E0B] px-1.5 py-0.5 text-[10px] font-mono font-bold">
                          {item.gb}GB
                        </div>
                        <div className="text-xs font-mono font-bold tabular-nums text-[#12251e] dark:text-[#f0f7f1] mt-1.5">
                          {item.price}
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-[#496056] dark:text-[#a5bdb0] group-hover:text-[#14634d] dark:group-hover:text-[#50c49a]" />
                    </Link>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (4 COLS): COMPACT WALLET ACTION CARD + QUICK ACTIONS + SUPPORT */}
        <div className="lg:col-span-4 space-y-5">
          {/* Compact Wallet Action Card */}
          <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-medium text-[#496056] dark:text-[#a5bdb0]">
                <Wallet className="h-4 w-4 text-[#14634d] dark:text-[#50c49a]" />
                <span>Available Balance</span>
              </div>
              <Link
                href="/dashboard/billing"
                className="inline-flex items-center gap-1 rounded-lg bg-[#14634d] hover:bg-[#104c3c] dark:bg-[#50c49a] dark:hover:bg-[#a5dec6] dark:text-[#102c24] px-3 py-1.5 text-xs font-semibold text-white transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Top Up</span>
              </Link>
            </div>

            <div className="text-3xl font-bold font-mono tabular-nums tracking-tight text-[#12251e] dark:text-[#f0f7f1]">
              {formatGHS(userBalance)}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[#d9e3da] dark:border-[#2b4539]">
              <Link
                href="/dashboard/billing"
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#1d342a] py-2 text-xs font-medium text-[#12251e] dark:text-[#f0f7f1] hover:border-[#14634d]/40 dark:hover:border-[#50c49a]/40 transition-colors"
              >
                <span>Deposit MoMo</span>
              </Link>
              <Link
                href="/dashboard/transactions"
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#1d342a] py-2 text-xs font-medium text-[#12251e] dark:text-[#f0f7f1] hover:border-[#14634d]/40 dark:hover:border-[#50c49a]/40 transition-colors"
              >
                <Clock className="h-3.5 w-3.5 text-[#496056] dark:text-[#a5bdb0]" />
                <span>Ledger</span>
              </Link>
            </div>
          </div>

          {/* Quick Actions Panel */}
          <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] p-5 space-y-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#496056] dark:text-[#a5bdb0]">
                Quick Actions
              </h3>
            </div>

            <div className="space-y-2">
              <Link
                href="/dashboard/buy-now"
                className="group flex items-center justify-between p-3 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#1d342a] hover:border-[#14634d]/50 dark:hover:border-[#50c49a]/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#14634d]/10 dark:bg-[#50c49a]/15 text-[#14634d] dark:text-[#50c49a]">
                    <Zap className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1]">
                      Buy Bundle
                    </div>
                    <div className="text-[11px] text-[#496056] dark:text-[#a5bdb0]">
                      Single recipient dispatch
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-[#496056] dark:text-[#a5bdb0] group-hover:text-[#14634d] dark:group-hover:text-[#50c49a] group-hover:translate-x-0.5 transition-all" />
              </Link>

              <Link
                href="/dashboard/send"
                className="group flex items-center justify-between p-3 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#1d342a] hover:border-[#14634d]/50 dark:hover:border-[#50c49a]/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#14634d]/10 dark:bg-[#50c49a]/15 text-[#14634d] dark:text-[#50c49a]">
                    <ShoppingCart className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1]">
                      Bulk Order
                    </div>
                    <div className="text-[11px] text-[#496056] dark:text-[#a5bdb0]">
                      Paste numbers or CSV upload
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-[#496056] dark:text-[#a5bdb0] group-hover:text-[#14634d] dark:group-hover:text-[#50c49a] group-hover:translate-x-0.5 transition-all" />
              </Link>

              <Link
                href="/dashboard/mtn-verification"
                className="group flex items-center justify-between p-3 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#1d342a] hover:border-[#D97706]/50 dark:hover:border-[#F59E0B]/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D97706]/10 dark:bg-[#F59E0B]/15 text-[#D97706] dark:text-[#F59E0B]">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1]">
                      MTN Verification
                    </div>
                    <div className="text-[11px] text-[#496056] dark:text-[#a5bdb0]">
                      Check subscriber eligibility
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-[#496056] dark:text-[#a5bdb0] group-hover:text-[#D97706] dark:group-hover:text-[#F59E0B] group-hover:translate-x-0.5 transition-all" />
              </Link>

              <Link
                href="/dashboard/reports"
                className="group flex items-center justify-between p-3 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#1d342a] hover:border-[#14634d]/50 dark:hover:border-[#50c49a]/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#e8eee7] dark:bg-[#172821] text-[#12251e] dark:text-[#f0f7f1] border border-[#d9e3da] dark:border-[#2b4539]">
                    <BarChart3 className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1]">
                      Analytics &amp; Reports
                    </div>
                    <div className="text-[11px] text-[#496056] dark:text-[#a5bdb0]">
                      Export &amp; track settlement
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-[#496056] dark:text-[#a5bdb0] group-hover:text-[#14634d] dark:group-hover:text-[#50c49a] group-hover:translate-x-0.5 transition-all" />
              </Link>
            </div>
          </div>

          {/* Carrier Dispatch Card */}
          <div className="rounded-xl border border-[#D97706]/30 dark:border-[#F59E0B]/30 bg-[#D97706]/5 dark:bg-[#F59E0B]/10 p-5 space-y-3">
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#F59E0B]">
                Direct Carrier Route
              </span>
              <h4 className="text-base font-bold text-[#12251e] dark:text-[#f0f7f1]">
                MTN Data Bundles
              </h4>
              <p className="text-xs text-[#496056] dark:text-[#a5bdb0]">
                Wholesale rates with automated delivery confirmation.
              </p>
            </div>

            <Link
              href="/dashboard/buy-now?network=MTN"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D97706] hover:bg-[#B45309] dark:bg-[#F59E0B] dark:hover:bg-[#D97706] text-white dark:text-[#101c18] font-semibold text-xs px-3.5 py-2 transition-colors"
            >
              <span>Order MTN</span>
              <span>→</span>
            </Link>
          </div>

          {/* Support Card */}
          <Link
            href="/admin/chat"
            className="group flex items-center justify-between p-4 rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] hover:border-[#14634d]/40 dark:hover:border-[#50c49a]/40 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#14634d]/10 dark:bg-[#50c49a]/15 text-[#14634d] dark:text-[#50c49a]">
                <Headphones className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1]">
                  Need assistance?
                </div>
                <div className="text-[11px] text-[#496056] dark:text-[#a5bdb0]">
                  Contact AMAK Support Desk
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-[#496056] dark:text-[#a5bdb0] group-hover:text-[#14634d] dark:group-hover:text-[#50c49a] group-hover:translate-x-0.5 transition-all" />
          </Link>
        </div>
      </div>
    </div>
  );
}
