"use client";

import * as React from "react";
import { ArrowDownToLine, CheckCircle2, Clock, RefreshCw, XCircle } from "lucide-react";
import { useToast } from "@/components/toast";
import { Spinner } from "@/components/shared";

interface WithdrawalItem {
  id: string;
  reference: string;
  amountGHS: number;
  feeGHS: number;
  netAmountGHS: number;
  network: string;
  momoNumber: string;
  accountName: string;
  status: string;
  adminNote: string | null;
  requestedAt: string;
  processedAt: string | null;
}

export function WalletWithdrawCard({
  balance,
  onSuccess,
}: {
  balance: number;
  onSuccess?: () => void;
}) {
  const { toast } = useToast();
  const [loading, setLoading] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [minAmount, setMinAmount] = React.useState(50);
  const [maxAmount, setMaxAmount] = React.useState(5000);
  const [feeGHS, setFeeGHS] = React.useState(1);
  const [withdrawals, setWithdrawals] = React.useState<WithdrawalItem[]>([]);

  const [amount, setAmount] = React.useState("");
  const [network, setNetwork] = React.useState<"MTN" | "TELECEL" | "AIRTELTIGO">("MTN");
  const [momoNumber, setMomoNumber] = React.useState("");
  const [accountName, setAccountName] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/wallet/withdraw", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setMinAmount(json.minAmount ?? 10);
        setMaxAmount(json.maxAmount ?? 5000);
        setFeeGHS(json.feeGHS ?? 1);
        setWithdrawals(json.withdrawals ?? []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const parsedAmount = Number(amount) || 0;
  const feePreview = parsedAmount > 0 ? Math.min(20, Math.max(1, Math.round(parsedAmount * 1) / 100)) : 0;
  const netPreview = Math.max(0, parsedAmount - feePreview);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(parsedAmount) || parsedAmount < minAmount) {
      toast(`Minimum withdrawal is GH₵ ${minAmount.toFixed(2)}`, "error");
      return;
    }
    if (parsedAmount > balance) {
      toast(`Insufficient balance (Available: GH₵ ${balance.toFixed(2)})`, "error");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: parsedAmount,
          network,
          momoNumber: momoNumber.trim(),
          accountName: accountName.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error ?? "Withdrawal request failed", "error");
        return;
      }
      toast(`Withdrawal ${json.reference} submitted for payout`, "success");
      setAmount("");
      await load();
      onSuccess?.();
    } catch {
      toast("Network error while submitting withdrawal", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 rounded-3xl border border-slate-200/90 dark:border-[#162740] bg-white dark:bg-[#0b1322] p-6 shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#162740]">
          <div className="flex items-center gap-2">
            <ArrowDownToLine className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Withdraw to MoMo
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            Avail: GH₵ {balance.toFixed(2)}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Amount (GHS)
            </label>
            <input
              type="number"
              step="0.01"
              min={minAmount}
              max={maxAmount}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Min ${minAmount.toFixed(2)}`}
              className="w-full h-11 rounded-xl border border-slate-200 dark:border-[#162740] bg-slate-50 dark:bg-[#070d18] px-3.5 text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Network
              </label>
              <select
                value={network}
                onChange={(e) => setNetwork(e.target.value as "MTN" | "TELECEL" | "AIRTELTIGO")}
                className="w-full h-11 rounded-xl border border-slate-200 dark:border-[#162740] bg-slate-50 dark:bg-[#070d18] px-3 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="MTN">MTN MoMo</option>
                <option value="TELECEL">Telecel Cash</option>
                <option value="AIRTELTIGO">AT Money</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                MoMo Number
              </label>
              <input
                type="tel"
                required
                pattern="0[0-9]{9}"
                maxLength={10}
                value={momoNumber}
                onChange={(e) => setMomoNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
                placeholder="0241234567"
                className="w-full h-11 rounded-xl border border-slate-200 dark:border-[#162740] bg-slate-50 dark:bg-[#070d18] px-3.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Registered Account Name
            </label>
            <input
              type="text"
              required
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="Name on MoMo account"
              className="w-full h-11 rounded-xl border border-slate-200 dark:border-[#162740] bg-slate-50 dark:bg-[#070d18] px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-[#070d18] border border-slate-200/80 dark:border-[#162740] p-3 text-xs space-y-1">
            <div className="flex justify-between text-slate-500 dark:text-slate-400">
              <span>MoMo Fee (1%, min GH₵ {feeGHS.toFixed(2)}, max GH₵ 20.00):</span>
              <span>GH₵ {feePreview.toFixed(2)}</span>
            </div>
            <div className="flex justify-between font-bold text-slate-900 dark:text-white">
              <span>You Will Receive:</span>
              <span className="text-emerald-600 dark:text-emerald-400">GH₵ {netPreview.toFixed(2)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || parsedAmount < minAmount || parsedAmount > balance}
            className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition disabled:opacity-40 cursor-pointer"
          >
            {submitting ? <Spinner className="h-4 w-4" /> : <ArrowDownToLine className="h-4 w-4" />}
            <span>{submitting ? "Submitting..." : "Request Withdrawal"}</span>
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 rounded-3xl border border-slate-200/90 dark:border-[#162740] bg-white dark:bg-[#0b1322] p-6 shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#162740]">
          <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
            Withdrawal History
          </h3>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="py-12 flex justify-center">
            <Spinner className="h-6 w-6 text-blue-600" />
          </div>
        ) : withdrawals.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
            No withdrawal requests yet. Storefront and affiliate commissions credit directly to your Main Wallet and can be withdrawn here.
          </div>
        ) : (
          <div className="mt-4 space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
            {withdrawals.map((w) => (
              <div
                key={w.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-[#162740] bg-slate-50/70 dark:bg-[#070d18] p-3.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    <span className="font-mono">{w.reference}</span>
                    <span className="text-slate-400">·</span>
                    <span>{w.network} {w.momoNumber}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {w.accountName} · {new Date(w.requestedAt).toLocaleString()}
                  </p>
                  {w.adminNote && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5">
                      Note: {w.adminNote}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-slate-900 dark:text-white">
                    GH₵ {w.netAmountGHS.toFixed(2)}
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase">
                    {w.status === "APPROVED" ? (
                      <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" /> Paid
                      </span>
                    ) : w.status === "REJECTED" ? (
                      <span className="text-rose-600 dark:text-rose-400 flex items-center gap-1">
                        <XCircle className="h-3 w-3" /> Rejected
                      </span>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1">
                        <Clock className="h-3 w-3" /> Pending
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
