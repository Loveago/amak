"use client";

import * as React from "react";
import { Send, RefreshCw, Key, ShieldCheck, CheckCircle2, XCircle, Clock, AlertTriangle, Play, Radio, Globe, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner, EmptyState } from "@/components/shared";
import { StatusBadge } from "@/components/status-badge";
import { useToast } from "@/components/toast";
import { formatDateTime } from "@/lib/types";

export function DeveloperWebhooksPanel() {
  const { toast } = useToast();
  const [loading, setLoading] = React.useState(true);
  const [webhook, setWebhook] = React.useState<any>(null);
  const [url, setUrl] = React.useState("");
  const [active, setActive] = React.useState(true);
  const [selectedEvents, setSelectedEvents] = React.useState<string[]>([
    "order.created",
    "order.processing",
    "order.completed",
    "order.failed",
    "order.cancelled",
  ]);
  const [saving, setSaving] = React.useState(false);
  const [testing, setTesting] = React.useState(false);
  const [retryingId, setRetryingId] = React.useState<string | null>(null);
  const [newSecretAlert, setNewSecretAlert] = React.useState<string | null>(null);

  const ALL_EVENTS = [
    { id: "order.created", label: "order.created", desc: "Dispatched immediately upon order ingestion" },
    { id: "order.processing", label: "order.processing", desc: "Fulfillment routed to carrier gateway" },
    { id: "order.completed", label: "order.completed", desc: "Data bundle verified delivered to MSISDN" },
    { id: "order.failed", label: "order.failed", desc: "Carrier rejected or delivery failed" },
    { id: "order.cancelled", label: "order.cancelled", desc: "Order voided and credits restored" },
  ];

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/developer/webhooks");
      const json = await res.json();
      if (json.webhook) {
        setWebhook(json.webhook);
        setUrl(json.webhook.url || "");
        setActive(json.webhook.active);
        setSelectedEvents(json.webhook.events || []);
      }
    } catch {
      toast("Failed to load webhook settings", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (rotateSecret = false) => {
    if (!url.trim() || (!url.startsWith("http://") && !url.startsWith("https://"))) {
      toast("Please enter a valid http:// or https:// URL", "error");
      return;
    }

    if (rotateSecret && !confirm("Rotating your secret will invalidate your current webhook secret immediately. Continue?")) {
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/developer/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          events: selectedEvents,
          active,
          rotateSecret,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        toast(json.error ?? "Failed to save webhook", "error");
        return;
      }

      if (json.newSecret) {
        setNewSecretAlert(json.newSecret);
      }

      toast("Webhook configuration saved", "success");
      load();
    } catch {
      toast("Error saving webhook configuration", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await fetch("/api/developer/webhooks/test", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error ?? "Test delivery failed", "error");
        return;
      }

      if (json.success) {
        toast("Test webhook delivered successfully!", "success");
      } else {
        toast(`Test delivery returned HTTP ${json.delivery?.statusCode || "error"}: ${json.delivery?.error || "failed"}`, "error");
      }
      load();
    } catch {
      toast("Error sending test webhook", "error");
    } finally {
      setTesting(false);
    }
  };

  const handleRetry = async (deliveryId: string) => {
    setRetryingId(deliveryId);
    try {
      const res = await fetch("/api/developer/webhooks/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deliveryId }),
      });
      const json = await res.json();
      if (json.success) {
        toast("Webhook delivery succeeded on retry!", "success");
      } else {
        toast(`Retry failed: ${json.delivery?.error || "HTTP error"}`, "error");
      }
      load();
    } catch {
      toast("Failed to retry webhook", "error");
    } finally {
      setRetryingId(null);
    }
  };

  const toggleEvent = (eventId: string) => {
    if (selectedEvents.includes(eventId)) {
      setSelectedEvents(selectedEvents.filter((e) => e !== eventId));
    } else {
      setSelectedEvents([...selectedEvents, eventId]);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner className="h-8 w-8 text-[#14634d] dark:text-[#50c49a]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Secret notice banner if just generated */}
      {newSecretAlert && (
        <div className="rounded-xl border border-[#14634d]/30 dark:border-[#50c49a]/30 bg-[#14634d]/10 dark:bg-[#50c49a]/10 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#14634d] dark:text-[#50c49a]" />
                <p className="text-xs font-bold uppercase tracking-wider text-[#14634d] dark:text-[#50c49a]">
                  New Signing Secret Generated
                </p>
              </div>
              <p className="mt-1 text-xs text-[#496056] dark:text-[#a5bdb0]">
                Verify inbound dispatches with the <code className="font-mono text-[#14634d] dark:text-[#50c49a]">X-AMAK-Signature</code> HMAC SHA-256 header:
              </p>
              <div className="mt-3 flex items-center gap-3">
                <code className="rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#101c18] px-4 py-2.5 font-mono text-xs font-bold text-[#14634d] dark:text-[#50c49a] select-all">
                  {newSecretAlert}
                </code>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setNewSecretAlert(null)}
              className="border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#101c18] text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1]"
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}

      {/* Configuration Card */}
      <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#d9e3da] dark:border-[#2b4539] pb-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-[#14634d]/25 dark:border-[#50c49a]/30 bg-[#14634d]/10 dark:bg-[#50c49a]/10 p-2.5 text-[#14634d] dark:text-[#50c49a]">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-[#12251e] dark:text-[#f0f7f1]">Webhook Telemetry Relay</h2>
              <p className="text-xs text-[#496056] dark:text-[#a5bdb0]">
                Receive real-time signed HTTP POST payloads whenever order state mutations occur.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {webhook?.url && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleTest}
                disabled={testing}
                className="gap-1.5 border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1] hover:border-[#14634d]/40 dark:hover:border-[#50c49a]/40 hover:text-[#14634d] dark:hover:text-[#50c49a]"
              >
                {testing ? <Spinner className="h-3.5 w-3.5 text-[#14634d] dark:text-[#50c49a]" /> : <Play className="h-3.5 w-3.5 text-[#14634d] dark:text-[#50c49a]" />}
                Ping Test Payload
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => handleSave(false)}
              disabled={saving}
              className="bg-[#14634d] dark:bg-[#50c49a] text-xs font-semibold text-white hover:bg-[#104c3c] dark:hover:bg-[#20785e]"
            >
              {saving ? <Spinner className="h-4 w-4" /> : "Deploy Configuration"}
            </Button>
          </div>
        </div>

        <div className="mt-6 space-y-6">
          <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[#12251e] dark:text-[#f0f7f1] flex items-center gap-2">
                <Globe className="h-4 w-4 text-[#14634d] dark:text-[#50c49a]" />
                Target Endpoint URL
              </label>
              <label className="flex items-center gap-2 text-xs font-bold text-[#12251e] dark:text-[#f0f7f1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="rounded border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] text-[#14634d] dark:text-[#50c49a] focus:ring-0 focus:ring-offset-0"
                />
                <span className={active ? "text-[#15803D] dark:text-[#22C55E]" : "text-[#496056] dark:text-[#a5bdb0]"}>
                  {active ? "RELAY ACTIVE" : "RELAY PAUSED"}
                </span>
              </label>
            </div>
            <input
              type="url"
              placeholder="https://yourdomain.com/api/webhooks/telecom"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] px-4 py-3 font-mono text-xs text-[#12251e] dark:text-[#f0f7f1] placeholder:text-[#496056]/60 dark:placeholder:text-[#a5bdb0]/60 focus:border-[#14634d] dark:focus:border-[#50c49a] focus:outline-none"
            />
          </div>

          {/* Subscribed events */}
          <div className="space-y-3">
            <label className="text-xs font-bold uppercase tracking-wider text-[#496056] dark:text-[#a5bdb0]">
              Subscribed Event Triggers
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ALL_EVENTS.map((ev) => {
                const checked = selectedEvents.includes(ev.id);
                return (
                  <label
                    key={ev.id}
                    onClick={() => toggleEvent(ev.id)}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                      checked
                        ? "border-[#14634d]/50 dark:border-[#50c49a]/50 bg-[#14634d]/10 dark:bg-[#50c49a]/10"
                        : "border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] hover:border-[#14634d]/30 dark:hover:border-[#50c49a]/30"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {}}
                      className="mt-0.5 rounded border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] text-[#14634d] dark:text-[#50c49a] focus:ring-0"
                    />
                    <div>
                      <p className="font-mono text-xs font-bold text-[#12251e] dark:text-[#f0f7f1]">{ev.label}</p>
                      <p className="mt-1 text-[11px] text-[#496056] dark:text-[#a5bdb0] leading-relaxed">{ev.desc}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Secret & Rotation */}
          {webhook && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] p-5">
              <div className="flex items-center gap-3">
                <div className="rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] p-2.5 text-[#14634d] dark:text-[#50c49a]">
                  <Key className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#12251e] dark:text-[#f0f7f1]">Payload Signature Secret</p>
                  <p className="mt-1 font-mono text-xs font-semibold text-[#14634d] dark:text-[#50c49a]">
                    {webhook.secretMasked || "whsec_••••••••••••••••••••••••"}
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleSave(true)}
                disabled={saving}
                className="border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1] hover:border-[#DC2626]/50 hover:text-[#DC2626] dark:hover:text-[#EF4444]"
              >
                Rotate Secret
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Deliveries Table */}
      <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#d9e3da] dark:border-[#2b4539] p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] p-2 text-[#14634d] dark:text-[#50c49a]">
              <Terminal className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-[#12251e] dark:text-[#f0f7f1]">Recent Webhook Dispatch Log</h3>
              <p className="text-xs text-[#496056] dark:text-[#a5bdb0]">Live ledger of outgoing HTTP notification dispatches and carrier handshakes.</p>
            </div>
          </div>
        </div>

        {!webhook?.deliveries || webhook.deliveries.length === 0 ? (
          <div className="py-16 text-center text-xs text-[#496056] dark:text-[#a5bdb0]">
            No webhook dispatches logged yet. Trigger a test dispatch above to verify your endpoint.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] text-[11px] font-bold uppercase tracking-wider text-[#496056] dark:text-[#a5bdb0]">
                  <th className="px-5 py-3.5">Trigger Event</th>
                  <th className="px-5 py-3.5">Delivery Status</th>
                  <th className="px-5 py-3.5">HTTP Response</th>
                  <th className="px-5 py-3.5">Latency</th>
                  <th className="px-5 py-3.5">Retry Attempt</th>
                  <th className="px-5 py-3.5">Timestamp</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d9e3da] dark:divide-[#2b4539] font-mono">
                {webhook.deliveries.map((d: any) => (
                  <tr key={d.id} className="hover:bg-[#e8eee7]/60 dark:hover:bg-white/[0.03] transition-colors">
                    <td className="px-5 py-3.5">
                      <span className="font-bold text-[#12251e] dark:text-[#f0f7f1]">{d.event}</span>
                      {d.orderId && (
                        <span className="ml-2 rounded bg-[#f4f7f2] dark:bg-[#101c18] px-2 py-0.5 text-[10px] text-[#14634d] dark:text-[#50c49a] border border-[#d9e3da] dark:border-[#2b4539]">
                          {d.orderId}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 text-[10px] font-bold ${
                          d.status === "SUCCESS"
                            ? "border border-[#15803D]/30 dark:border-[#22C55E]/30 bg-[#15803D]/10 dark:bg-[#22C55E]/10 text-[#15803D] dark:text-[#22C55E]"
                            : "border border-[#DC2626]/30 dark:border-[#EF4444]/30 bg-[#DC2626]/10 dark:bg-[#EF4444]/10 text-[#DC2626] dark:text-[#EF4444]"
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${d.status === "SUCCESS" ? "bg-[#15803D] dark:bg-[#22C55E]" : "bg-[#DC2626] dark:bg-[#EF4444]"}`} />
                        {d.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-[#12251e] dark:text-[#f0f7f1]">
                      {d.statusCode ? (
                        <span className={d.statusCode >= 200 && d.statusCode < 300 ? "text-[#15803D] dark:text-[#22C55E]" : "text-[#D97706] dark:text-[#F59E0B]"}>
                          HTTP {d.statusCode}
                        </span>
                      ) : (
                        <span className="text-[#496056] dark:text-[#a5bdb0]">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-[#496056] dark:text-[#a5bdb0]">
                      {d.responseTimeMs ? `${d.responseTimeMs}ms` : "—"}
                    </td>
                    <td className="px-5 py-3.5 text-[#496056] dark:text-[#a5bdb0]">
                      {d.attempt} / {d.maxAttempts}
                    </td>
                    <td className="px-5 py-3.5 text-[11px] text-[#496056] dark:text-[#a5bdb0] font-sans">
                      {formatDateTime(d.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {d.status !== "SUCCESS" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRetry(d.id)}
                          disabled={retryingId === d.id}
                          className="h-7 border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] px-2.5 text-[11px] font-semibold text-[#12251e] dark:text-[#f0f7f1] hover:border-[#14634d]/40 dark:hover:border-[#50c49a]/40 hover:text-[#14634d] dark:hover:text-[#50c49a] gap-1"
                        >
                          {retryingId === d.id ? <Spinner className="h-3 w-3 text-[#14634d] dark:text-[#50c49a]" /> : <RefreshCw className="h-3 w-3" />}
                          Re-dispatch
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
