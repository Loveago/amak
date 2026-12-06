"use client";

import * as React from "react";
import { Search, Filter, RefreshCw, ExternalLink, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner, EmptyState } from "@/components/shared";
import { StatusBadge } from "@/components/status-badge";
import { formatDateTime, formatGHS, sanitizeCustomerRefundNote } from "@/lib/types";

export function DeveloperOrdersPanel() {
  const [orders, setOrders] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [networkFilter, setNetworkFilter] = React.useState("ALL");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [selectedOrder, setSelectedOrder] = React.useState<any | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "20");
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (networkFilter !== "ALL") params.set("network", networkFilter);
      if (search.trim()) params.set("reference", search.trim());

      const res = await fetch(`/v1/orders?${params.toString()}`);
      const json = await res.json();
      if (json.success && json.data) {
        setOrders(json.data.orders || []);
        setTotalPages(json.data.totalPages || 1);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, networkFilter, search]);

  React.useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      {/* Filters Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#496056] dark:text-[#a5bdb0]" />
            <input
              type="text"
              placeholder="Search reference..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="h-9 w-48 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] pl-8 pr-3 text-xs text-[#12251e] dark:text-[#f0f7f1] placeholder:text-[#496056]/60 dark:placeholder:text-[#a5bdb0]/60 focus:border-[#14634d] dark:focus:border-[#50c49a] focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] px-3 text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1] focus:border-[#14634d] dark:focus:border-[#50c49a] focus:outline-none [&>option]:bg-white dark:[&>option]:bg-[#172821] [&>option]:text-[#12251e] dark:[&>option]:text-[#f0f7f1]"
          >
            <option value="ALL">All Statuses</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="PENDING">PENDING</option>
            <option value="PROCESSING">PROCESSING</option>
            <option value="FAILED">FAILED</option>
          </select>

          <select
            value={networkFilter}
            onChange={(e) => {
              setNetworkFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] px-3 text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1] focus:border-[#14634d] dark:focus:border-[#50c49a] focus:outline-none [&>option]:bg-white dark:[&>option]:bg-[#172821] [&>option]:text-[#12251e] dark:[&>option]:text-[#f0f7f1]"
          >
            <option value="ALL">All Networks</option>
            <option value="MTN">MTN</option>
            <option value="TELECEL">Telecel</option>
            <option value="AIRTELTIGO">AirtelTigo</option>
          </select>
        </div>

        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 h-9 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] px-3 py-1 text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1] hover:border-[#14634d]/40 dark:hover:border-[#50c49a]/40 hover:text-[#14634d] dark:hover:text-[#50c49a]"
        >
          <RefreshCw className="h-3.5 w-3.5 text-[#14634d] dark:text-[#50c49a]" /> Refresh
        </button>
      </div>

      {/* Orders Table */}
      <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16">
            <Spinner className="h-8 w-8 text-[#14634d] dark:text-[#50c49a]" />
          </div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="h-12 w-12 rounded-xl bg-[#14634d]/10 dark:bg-[#50c49a]/10 border border-[#14634d]/20 dark:border-[#50c49a]/20 text-[#14634d] dark:text-[#50c49a] flex items-center justify-center mx-auto">
              <Search className="h-6 w-6" />
            </div>
            <p className="text-base font-bold text-[#12251e] dark:text-[#f0f7f1]">No API orders found</p>
            <p className="text-xs text-[#496056] dark:text-[#a5bdb0] max-w-sm mx-auto">
              Orders created via POST /v1/orders will appear here in real-time.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] text-[#496056] dark:text-[#a5bdb0] uppercase tracking-wider text-[11px] font-bold">
                <tr>
                  <th className="px-5 py-3.5">Order ID &amp; Ref</th>
                  <th className="px-4 py-3.5">Network &amp; Package</th>
                  <th className="px-4 py-3.5">Recipient</th>
                  <th className="px-4 py-3.5">Amount</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Created At</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d9e3da] dark:divide-[#2b4539]">
                {orders.map((o) => (
                  <tr key={o.orderId} className="hover:bg-[#e8eee7]/60 dark:hover:bg-white/[0.03] transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-mono font-bold text-[#14634d] dark:text-[#50c49a]">{o.orderId}</p>
                      <p className="font-mono text-[11px] text-[#496056] dark:text-[#a5bdb0]">{o.reference || "No ref"}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-bold text-[#12251e] dark:text-[#f0f7f1]">{o.network}</span>
                      <p className="text-[11px] text-[#496056] dark:text-[#a5bdb0]">{o.package}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[#12251e] dark:text-[#f0f7f1]">
                      {o.recipient}
                    </td>
                    <td className="px-4 py-3.5 font-mono font-bold tabular-nums text-[#12251e] dark:text-[#f0f7f1]">
                      {formatGHS(o.amount)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="px-4 py-3.5 text-[11px] text-[#496056] dark:text-[#a5bdb0] font-mono">
                      {formatDateTime(o.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => setSelectedOrder(o)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] px-2.5 py-1 text-xs font-semibold text-[#14634d] dark:text-[#50c49a] hover:border-[#14634d]/40 dark:hover:border-[#50c49a]/40"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#d9e3da] dark:border-[#2b4539] p-4 text-xs">
            <p className="text-[#496056] dark:text-[#a5bdb0] font-mono">Page {page} of {totalPages}</p>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="px-3 py-1.5 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] font-semibold text-[#12251e] dark:text-[#f0f7f1] disabled:opacity-40"
              >
                Previous
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
                className="px-3 py-1.5 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] font-semibold text-[#12251e] dark:text-[#f0f7f1] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-[#172821] p-6 shadow-xl border border-[#d9e3da] dark:border-[#2b4539]">
            <div className="flex items-center justify-between border-b border-[#d9e3da] dark:border-[#2b4539] pb-3">
              <h3 className="text-base font-bold text-[#12251e] dark:text-[#f0f7f1] tracking-tight">Order Details: {selectedOrder.orderId}</h3>
              <button onClick={() => setSelectedOrder(null)} className="text-[#496056] hover:text-[#12251e] dark:text-[#a5bdb0] dark:hover:text-[#f0f7f1] text-base">
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#f4f7f2] dark:bg-[#101c18] border border-[#d9e3da] dark:border-[#2b4539] p-4 font-mono">
                <div>
                  <p className="text-[#496056] dark:text-[#a5bdb0] uppercase text-[10px]">Order ID</p>
                  <p className="font-bold text-[#14634d] dark:text-[#50c49a]">{selectedOrder.orderId}</p>
                </div>
                <div>
                  <p className="text-[#496056] dark:text-[#a5bdb0] uppercase text-[10px]">External Ref</p>
                  <p className="font-bold text-[#12251e] dark:text-[#f0f7f1]">{selectedOrder.reference || "None"}</p>
                </div>
                <div>
                  <p className="text-[#496056] dark:text-[#a5bdb0] uppercase text-[10px]">Recipient</p>
                  <p className="font-bold text-[#12251e] dark:text-[#f0f7f1]">{selectedOrder.recipient}</p>
                </div>
                <div>
                  <p className="text-[#496056] dark:text-[#a5bdb0] uppercase text-[10px]">Network &amp; Package</p>
                  <p className="font-bold text-[#12251e] dark:text-[#f0f7f1]">
                    {selectedOrder.network} - {selectedOrder.package}
                  </p>
                </div>
                <div>
                  <p className="text-[#496056] dark:text-[#a5bdb0] uppercase text-[10px]">Amount Charged</p>
                  <p className="font-bold tabular-nums text-[#12251e] dark:text-[#f0f7f1]">{formatGHS(selectedOrder.amount)}</p>
                </div>
                <div>
                  <p className="text-[#496056] dark:text-[#a5bdb0] uppercase text-[10px]">Status</p>
                  <div className="mt-0.5">
                    <StatusBadge status={selectedOrder.status} />
                  </div>
                </div>
              </div>

              {selectedOrder.failureReason && (
                <div className="rounded-lg border border-[#DC2626]/30 dark:border-[#EF4444]/30 bg-[#DC2626]/10 dark:bg-[#EF4444]/10 p-3 text-[#DC2626] dark:text-[#EF4444]">
                  <p className="font-bold">Failure Reason:</p>
                  <p className="mt-0.5">{sanitizeCustomerRefundNote(selectedOrder.failureReason, selectedOrder.amount)}</p>
                </div>
              )}

              <div className="space-y-1 text-[#496056] dark:text-[#a5bdb0] pt-1 font-mono text-[11px]">
                <p>Created: {formatDateTime(selectedOrder.createdAt)}</p>
                {selectedOrder.completedAt && <p>Completed: {formatDateTime(selectedOrder.completedAt)}</p>}
                {selectedOrder.isSandbox && (
                  <p className="text-[#D97706] dark:text-[#F59E0B] font-semibold">Environment: SANDBOX (Test order)</p>
                )}
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                onClick={() => setSelectedOrder(null)}
                className="rounded-lg bg-[#14634d] dark:bg-[#50c49a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#104c3c] dark:hover:bg-[#20785e]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
