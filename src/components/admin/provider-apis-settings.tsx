"use client";

import * as React from "react";
import { GrandTechAfaSettings } from "@/components/admin/grandtech-afa-settings";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/toast";
import {
  Server,
  Zap,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  FileSpreadsheet,
  Globe,
  Sliders,
  Activity,
  Eye,
  EyeOff,
} from "lucide-react";
import Link from "next/link";

const networkRows = [
  { key: "MTN", label: "MTN Data (Regular)" },
  { key: "MTN_XPRESS", label: "MTN Xpress (Special)" },
  { key: "TELECEL", label: "Telecel / Vodafone" },
  { key: "AIRTELTIGO_ISHARE", label: "AirtelTigo iShare" },
  { key: "AIRTELTIGO_BIGTIME", label: "AirtelTigo Big Time" },
];

interface Props {
  settings: Record<string, string>;
  setSettings: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  onSave?: () => Promise<void>;
  saving?: boolean;
}

export function ProviderApisSettings({ settings, setSettings, onSave, saving }: Props) {
  const { toast } = useToast();

  const [syncing, setSyncing] = React.useState(false);
  const [testingConnection, setTestingConnection] = React.useState(false);
  const [testingGrandTech, setTestingGrandTech] = React.useState(false);
  const [testingDataHubNet, setTestingDataHubNet] = React.useState(false);
  const [showElitnutKey, setShowElitnutKey] = React.useState(false);
  const [showGrandTechKey, setShowGrandTechKey] = React.useState(false);
  const [showDataHubNetKey, setShowDataHubNetKey] = React.useState(false);
  const [testResult, setTestResult] = React.useState<{
    provider: string;
    message: string;
    success: boolean;
  } | null>(null);

  const isRoutingEnabled = settings.provider_routing_enabled === "true";
  const isElitnutEnabled = settings.elitnut_enabled !== "false";
  const isGrandTechEnabled = settings.grandtech_enabled !== "false";
  const isDataHubNetEnabled = settings.datahubnet_enabled !== "false";
  const applyElitnutAllPreset = () => {
    setSettings((s) => ({
      ...s,
      provider_routing_enabled: "true",
      provider_routing_default: "ELITNUT",
      provider_route_MTN: "ELITNUT",
      provider_route_MTN_XPRESS: "ELITNUT",
      provider_route_TELECEL: "ELITNUT",
      provider_route_AIRTELTIGO_ISHARE: "ELITNUT",
      provider_route_AIRTELTIGO_BIGTIME: "ELITNUT",
    }));
    toast("Preset applied: All Networks → Elitnut API", "success");
  };

  const applyManualAllPreset = () => {
    setSettings((s) => ({
      ...s,
      provider_routing_enabled: "true",
      provider_routing_default: "MANUAL",
      provider_route_MTN: "MANUAL",
      provider_route_MTN_XPRESS: "MANUAL",
      provider_route_TELECEL: "MANUAL",
      provider_route_AIRTELTIGO_ISHARE: "MANUAL",
      provider_route_AIRTELTIGO_BIGTIME: "MANUAL",
    }));
    toast("Preset applied: All Networks → Manual File Export", "success");
  };

  const syncInFlight = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/admin/provider-apis/sync", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Sync failed");
      toast(`Sync complete: ${json.checked} checked, ${json.updated} updated.`, "success");
    } catch (err: any) {
      toast(err.message, "error");
    } finally {
      setSyncing(false);
    }
  };

  const testElitnutConnection = async () => {
    setTestingConnection(true);
    setTestResult(null);
    try {
      const response = await fetch("/api/admin/provider-apis/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "ELITNUT", apiKey: settings.elitnut_api_key }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Elitnut connection test failed.");
      setTestResult({ provider: "Elitnut", message: "Transaction history is reachable.", success: true });
    } catch (error) {
      setTestResult({ provider: "Elitnut", message: (error as Error).message, success: false });
    } finally {
      setTestingConnection(false);
    }
  };

  const testGrandTechConnection = async () => {
    setTestingGrandTech(true);
    setTestResult(null);
    try {
      const response = await fetch("/api/admin/provider-apis/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "GRANDTECH", apiKey: settings.grandtech_api_key }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "GrandCodes connection test failed.");
      setTestResult({ provider: "GrandCodes", message: "GrandCodes API is reachable and authenticated.", success: true });
    } catch (error) {
      setTestResult({ provider: "GrandCodes", message: (error as Error).message, success: false });
    } finally {
      setTestingGrandTech(false);
    }
  };

  const testDataHubNetConnection = async () => {
    setTestingDataHubNet(true);
    setTestResult(null);
    try {
      const response = await fetch("/api/admin/provider-apis/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "DATAHUBNET", apiKey: settings.datahubnet_api_key }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "DataHubNet connection test failed.");
      setTestResult({ provider: "DataHubNet", message: "DataHubNet API is reachable and authenticated.", success: true });
    } catch (error) {
      setTestResult({ provider: "DataHubNet", message: (error as Error).message, success: false });
    } finally {
      setTestingDataHubNet(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Master Switch Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex h-2.5 w-2.5 rounded-full ${
                  isRoutingEnabled ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                }`}
              />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Automated Order Processing (Provider APIs)
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl leading-relaxed">
              When <strong>ON</strong>, orders placed for assigned networks are immediately dispatched
              to Elitnut and status updates are tracked automatically.
              When <strong>OFF</strong>, orders remain in PENDING status for manual file export.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={isRoutingEnabled}
              onClick={() =>
                setSettings((s) => ({
                  ...s,
                  provider_routing_enabled: isRoutingEnabled ? "false" : "true",
                }))
              }
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                isRoutingEnabled ? "bg-brand-600" : "bg-slate-300 dark:bg-slate-700"
              }`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                  isRoutingEnabled ? "left-[25px]" : "left-1"
                }`}
              />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="space-y-1.5">
            <Label>Public App Base URL (for Webhooks & Callbacks)</Label>
            <Input
              type="url"
              placeholder="https://your-domain.com"
              value={settings.app_base_url ?? ""}
              onChange={(e) => setSettings((s) => ({ ...s, app_base_url: e.target.value }))}
            />
            <p className="text-[11px] text-slate-400">
              Used as the base domain when notifying provider APIs where to deliver status webhooks.
            </p>
          </div>

          <div className="flex flex-col justify-end gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={applyElitnutAllPreset}
                className="text-xs text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50 font-semibold"
              >
                <Zap className="h-3.5 w-3.5 mr-1 text-emerald-600" /> Route All → Elitnut API
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={applyManualAllPreset}
                className="text-xs text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 mr-1" /> Manual Export All
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={syncInFlight}
                disabled={syncing}
                className="text-xs"
                title="Sync in-flight orders"
              >
                <RefreshCw className={`h-3.5 w-3.5 mr-1 ${syncing ? "animate-spin" : ""}`} /> Sync In-Flight Orders
              </Button>
            </div>
            <p className="text-[11px] text-slate-400">
              Quick presets: <strong>Route All → Elitnut API</strong>, or <strong>Manual Export All</strong>.
            </p>
          </div>
        </div>

        {/* Background Status Poller Setting */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <RefreshCw
                  className={`h-4 w-4 ${
                    settings.provider_sync_poller_enabled !== "false"
                      ? "text-brand-600"
                      : "text-slate-400"
                  }`}
                />
                Automated Status Poller (Background Puller)
                <span
                  className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                    settings.provider_sync_poller_enabled !== "false"
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                  }`}
                >
                  {settings.provider_sync_poller_enabled !== "false"
                    ? "Active (every 120s)"
                    : "Paused"}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xl leading-relaxed">
                Checks Elitnut every 120 seconds for in-flight orders.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.provider_sync_poller_enabled !== "false"}
              onClick={() =>
                setSettings((s) => ({
                  ...s,
                  provider_sync_poller_enabled:
                    s.provider_sync_poller_enabled === "false" ? "true" : "false",
                }))
              }
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                settings.provider_sync_poller_enabled !== "false"
                  ? "bg-brand-600"
                  : "bg-slate-300 dark:bg-slate-700"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                  settings.provider_sync_poller_enabled !== "false"
                    ? "left-[22px]"
                    : "left-0.5"
                }`}
              />
            </button>
          </div>

        </div>
      </div>

      {/* Quick Link to Order API Logs */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/60 p-4 shadow-sm dark:border-indigo-900/40 dark:bg-indigo-950/20">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              Order API Logs & Diagnostics
            </h4>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Inspect provider API request/response payloads, HTTP error codes, and why order dispatches failed.
            </p>
          </div>
        </div>
        <Link
          href="/admin/order-api-logs"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
        >
          View Order API Logs →
        </Link>
      </div>

      {/* Test Feedback Banner */}
      {testResult && (
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 text-xs ${
            testResult.success
              ? "bg-emerald-50/80 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200"
              : "bg-rose-50/80 border-rose-200 text-rose-900 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200"
          }`}
        >
          {testResult.success ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 overflow-hidden break-all">
            <strong>{testResult.provider}:</strong> {testResult.message}
          </div>
          <button
            onClick={() => setTestResult(null)}
            className="text-slate-400 hover:text-slate-600 font-bold ml-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* 2. Network Routing Matrix */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-brand-50 dark:bg-brand-950/60 flex items-center justify-center text-brand-600">
              <Sliders className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Network-to-Provider Routing Matrix
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Assign which provider dispenses each carrier network. Select Elitnut API or Manual File Export per network.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-slate-400 dark:text-slate-500">
            {networkRows.length} Networks Configured
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 uppercase tracking-wider">
                <th className="py-2.5 px-3 font-medium">Network / Bundle Type</th>
                <th className="py-2.5 px-3 font-medium text-center">Elitnut API</th>
                <th className="py-2.5 px-3 font-medium text-center">GrandCodes API</th>
                <th className="py-2.5 px-3 font-medium text-center">DataHubNet API</th>
                <th className="py-2.5 px-3 font-medium text-center">Manual File Export</th>
                <th className="py-2.5 px-3 font-medium text-right">Active Mode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {networkRows.map((row) => {
                const settingKey = `provider_route_${row.key}`;
                const rawVal = settings[settingKey];
                const currentVal =
                  rawVal === "MANUAL"
                    ? "MANUAL"
                    : rawVal === "GRANDTECH"
                      ? "GRANDTECH"
                      : rawVal === "DATAHUBNET"
                        ? "DATAHUBNET"
                        : "ELITNUT";

                return (
                  <tr key={row.key} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-3 font-medium text-slate-800 dark:text-slate-200">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{row.label}</span>
                        <span className="text-[10px] text-slate-400 font-mono">({row.key})</span>
                      </div>
                    </td>

                    {/* 1. Elitnut Option */}
                    <td className="py-3 px-3 text-center">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name={settingKey}
                          value="ELITNUT"
                          checked={currentVal === "ELITNUT"}
                          onChange={() =>
                            setSettings((s) => ({ ...s, [settingKey]: "ELITNUT" }))
                          }
                          className="text-emerald-600 focus:ring-emerald-500"
                        />
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium text-xs">
                          Elitnut API
                        </span>
                      </label>
                    </td>

                    {/* 2. GrandCodes Option */}
                    <td className="py-3 px-3 text-center">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name={settingKey}
                          value="GRANDTECH"
                          checked={currentVal === "GRANDTECH"}
                          onChange={() =>
                            setSettings((s) => ({ ...s, [settingKey]: "GRANDTECH" }))
                          }
                          className="text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-indigo-700 dark:text-indigo-400 font-medium text-xs">
                          GrandCodes API
                        </span>
                      </label>
                    </td>

                    {/* 3. DataHubNet Option */}
                    <td className="py-3 px-3 text-center">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name={settingKey}
                          value="DATAHUBNET"
                          checked={currentVal === "DATAHUBNET"}
                          onChange={() =>
                            setSettings((s) => ({ ...s, [settingKey]: "DATAHUBNET" }))
                          }
                          className="text-cyan-600 focus:ring-cyan-500"
                        />
                        <span className="text-cyan-700 dark:text-cyan-400 font-medium text-xs">
                          DataHubNet API
                        </span>
                      </label>
                    </td>

                    {/* 3. Manual Export Option */}
                    <td className="py-3 px-3 text-center">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name={settingKey}
                          value="MANUAL"
                          checked={currentVal === "MANUAL"}
                          onChange={() => setSettings((s) => ({ ...s, [settingKey]: "MANUAL" }))}
                          className="text-slate-600 focus:ring-slate-500"
                        />
                        <span className="text-slate-600 dark:text-slate-400 text-xs">Manual Export</span>
                      </label>
                    </td>

                    {/* 4. Active Mode Pill */}
                    <td className="py-3 px-3 text-right">
                      {!isRoutingEnabled ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                          Export Manual (Routing Off)
                        </span>
                      ) : currentVal === "ELITNUT" ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 font-semibold">
                          ⚡ Elitnut API
                        </span>
                      ) : currentVal === "GRANDTECH" ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 font-semibold">
                          ⚡ GrandCodes API
                        </span>
                      ) : currentVal === "DATAHUBNET" ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300 font-semibold">
                          ⚡ DataHubNet API
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                          📁 Manual Export
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Select whether MTN, Telecel, or AirtelTigo orders use <strong>Elitnut API</strong> or <strong>Manual File Export</strong>.</span>
          </div>
          <span className="text-[11px] text-slate-400 italic">Direct automated delivery</span>
        </div>
      </div>

      {/* 3. Elitnut Developer API Gateway Configuration */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-600 shadow-sm">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Elitnut Developer API Gateway
                </h3>
                <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                  REST
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Official telecom integration for dispensing Ghanaian data bundles across MTN, Telecel, and AirtelTigo.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Enable Elitnut:</span>
            <button
              type="button"
              role="switch"
              aria-checked={isElitnutEnabled}
              onClick={() =>
                setSettings((s) => ({
                  ...s,
                  elitnut_enabled: isElitnutEnabled ? "false" : "true",
                }))
              }
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                isElitnutEnabled ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                  isElitnutEnabled ? "left-[22px]" : "left-0.5"
                }`}
              />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          {/* API Key */}
          <div className="space-y-1.5">
            <Label className="flex items-center justify-between">
              <span>Secret API Key (Authorization Bearer Token)</span>
              <span className="text-[10px] text-slate-400">From the Elitnut portal</span>
            </Label>
            <div className="relative">
              <Input
                type={showElitnutKey ? "text" : "password"}
                autoComplete="new-password"
                name="elitnut_api_key_secret"
                placeholder={settings.elitnut_key_configured === "true" ? "Key configured · enter to replace" : "Enter your Elitnut key"}
                value={settings.elitnut_api_key ?? ""}
                onChange={(e) => setSettings((s) => ({ ...s, elitnut_api_key: e.target.value }))}
                className="pr-10 font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => setShowElitnutKey(!showElitnutKey)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showElitnutKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Sent in the <code>Authorization: Bearer &lt;key&gt;</code> HTTP header.
            </p>
          </div>

          <div className="flex items-end">
            <Button type="button" variant="outline" size="sm" onClick={testElitnutConnection} disabled={testingConnection}>
              {testingConnection ? "Checking…" : "Test transaction history"}
            </Button>
          </div>
        </div>
      </div>

      {/* 4. GrandCodes Data Orders Gateway Configuration */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 shadow-sm">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  GrandCodes Data Orders Gateway
                </h3>
                <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300">
                  POST API
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Dispense Telecel, MTN, or AirtelTigo data orders via GrandCodes (`grandcoders.net`).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Enable GrandCodes:</span>
            <button
              type="button"
              role="switch"
              aria-checked={isGrandTechEnabled}
              onClick={() =>
                setSettings((s) => ({
                  ...s,
                  grandtech_enabled: isGrandTechEnabled ? "false" : "true",
                }))
              }
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                isGrandTechEnabled ? "bg-indigo-600" : "bg-slate-300 dark:bg-slate-700"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                  isGrandTechEnabled ? "left-[22px]" : "left-0.5"
                }`}
              />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="space-y-1.5">
            <Label className="flex items-center justify-between">
              <span>GrandCodes API Key (`x-api-key`)</span>
              <span className="text-[10px] text-slate-400">Falls back to GrandCodes AFA key if blank</span>
            </Label>
            <div className="relative">
              <Input
                type={showGrandTechKey ? "text" : "password"}
                autoComplete="new-password"
                name="grandcodes_api_key_secret"
                placeholder={settings.grandtech_key_configured === "true" ? "Key configured · enter to replace" : "Enter your GrandCodes key (dfp_...)"}
                value={settings.grandtech_api_key ?? ""}
                onChange={(e) => setSettings((s) => ({ ...s, grandtech_api_key: e.target.value }))}
                className="pr-10 font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => setShowGrandTechKey(!showGrandTechKey)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showGrandTechKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Set Telecel or MTN to <strong>GrandCodes API</strong> in the routing matrix above, then click Save Settings.
            </p>
          </div>

          <div className="flex items-end">
            <Button type="button" variant="outline" size="sm" onClick={testGrandTechConnection} disabled={testingGrandTech}>
              {testingGrandTech ? "Checking…" : "Test GrandCodes connection"}
            </Button>
          </div>
        </div>
      </div>

      {/* 5. DataHubNet Gateway Configuration */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 flex items-center justify-center text-cyan-600 shadow-sm">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  DataHubNet Gateway
                </h3>
                <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-cyan-100 text-cyan-800 dark:bg-cyan-950/80 dark:text-cyan-300">
                  REST
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Dispense MTN, MTN Xpress, Telecel, or AirtelTigo orders via DataHubNet (`datahubnet.online`).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Enable DataHubNet:</span>
            <button
              type="button"
              role="switch"
              aria-checked={isDataHubNetEnabled}
              onClick={() =>
                setSettings((s) => ({
                  ...s,
                  datahubnet_enabled: isDataHubNetEnabled ? "false" : "true",
                }))
              }
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                isDataHubNetEnabled ? "bg-cyan-600" : "bg-slate-300 dark:bg-slate-700"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                  isDataHubNetEnabled ? "left-[22px]" : "left-0.5"
                }`}
              />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="space-y-1.5">
            <Label>DataHubNet API Key (`Authorization: Api-Key ...`)</Label>
            <div className="relative">
              <Input
                type={showDataHubNetKey ? "text" : "password"}
                autoComplete="new-password"
                name="datahubnet_api_key_secret"
                placeholder={settings.datahubnet_key_configured === "true" ? "Key configured · enter to replace" : "Enter your DataHubNet API key"}
                value={settings.datahubnet_api_key ?? ""}
                onChange={(e) => setSettings((s) => ({ ...s, datahubnet_api_key: e.target.value }))}
                className="pr-10 font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => setShowDataHubNetKey(!showDataHubNetKey)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showDataHubNetKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Select <strong>DataHubNet API</strong> for any network in the routing matrix above, then click Save Settings.
            </p>
          </div>

          <div className="flex items-end">
            <Button type="button" variant="outline" size="sm" onClick={testDataHubNetConnection} disabled={testingDataHubNet}>
              {testingDataHubNet ? "Checking…" : "Test DataHubNet connection"}
            </Button>
          </div>
        </div>
      </div>

      <GrandTechAfaSettings />
    </div>
  );
}
