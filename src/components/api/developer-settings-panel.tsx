"use client";

import * as React from "react";
import { Settings, Shield, Sliders, Lock, Key, ExternalLink } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";

interface DeveloperSettingsProps {
  application: any | null;
  onNavigateTab: (tab: string) => void;
}

export function DeveloperSettingsPanel({ application, onNavigateTab }: DeveloperSettingsProps) {
  const isApproved = application?.status === "APPROVED";

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] p-6">
        <div className="flex items-center gap-3 border-b border-[#d9e3da] dark:border-[#2b4539] pb-4">
          <div className="rounded-lg bg-[#14634d]/10 dark:bg-[#50c49a]/10 border border-[#14634d]/25 dark:border-[#50c49a]/30 p-2.5 text-[#14634d] dark:text-[#50c49a]">
            <Settings className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#12251e] dark:text-[#f0f7f1] tracking-tight">Developer API Settings &amp; Gateway Quotas</h3>
            <p className="text-xs text-[#496056] dark:text-[#a5bdb0]">
              Overview of authorized telecom scopes, production rate limits, and environment policies.
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] p-4.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#496056] dark:text-[#a5bdb0]">Access Status</span>
              <StatusBadge status={application?.status || "NOT_APPLIED"} />
            </div>
            <p className="mt-2 text-xs text-[#496056] dark:text-[#a5bdb0]">
              {isApproved
                ? "Your account is authorized to issue live production requests to carrier gateways."
                : "Submit or await review of your developer access application."}
            </p>
          </div>

          <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] p-4.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#496056] dark:text-[#a5bdb0]">Rate Limit</span>
              <span className="font-mono text-xs font-bold text-[#14634d] dark:text-[#50c49a]">
                {application?.rateLimitPerMin || 60} req/min
              </span>
            </div>
            <p className="mt-2 text-xs text-[#496056] dark:text-[#a5bdb0]">
              Applies across active API keys. Requests exceeding this threshold receive HTTP 429.
            </p>
          </div>

          <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] p-4.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#496056] dark:text-[#a5bdb0]">Daily Order Quota</span>
              <span className="font-mono text-xs font-bold text-[#D97706] dark:text-[#F59E0B]">
                {(application?.dailyRequestLimit || 5000).toLocaleString()} req/day
              </span>
            </div>
            <p className="mt-2 text-xs text-[#496056] dark:text-[#a5bdb0]">
              Standard daily throughput cap. Contact administration to request custom wholesale limits.
            </p>
          </div>
        </div>

        {/* Granted Scopes */}
        <div className="mt-6 rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] p-5">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#14634d] dark:text-[#50c49a]" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#12251e] dark:text-[#f0f7f1]">
              Assigned Security Scopes
            </h4>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {(application?.allowedScopes || "networks:read,packages:read,orders:create,orders:read,orders:status,balance:read,webhooks:read,webhooks:manage,numbers:verify")
              .split(",")
              .map((s: string) => (
                <span
                  key={s.trim()}
                  className="rounded-md bg-white dark:bg-[#172821] border border-[#d9e3da] dark:border-[#2b4539] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#12251e] dark:text-[#f0f7f1]"
                >
                  {s.trim()}
                </span>
              ))}
          </div>
        </div>

        {/* IP Restrictions */}
        <div className="mt-4 rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] p-5">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#D97706] dark:text-[#F59E0B]" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#12251e] dark:text-[#f0f7f1]">
              Server IP Whitelist
            </h4>
          </div>
          <p className="mt-2 text-xs text-[#496056] dark:text-[#a5bdb0] font-mono">
            {application?.ipRestrictions
              ? `Restricted to originating IP addresses: ${application.ipRestrictions}`
              : "No IP restrictions currently enforced. Any server bearing your secret key can submit requests."}
          </p>
        </div>

        {/* Quick links */}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#d9e3da] dark:border-[#2b4539] pt-5">
          <button
            onClick={() => onNavigateTab("credentials")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] px-3.5 py-2 text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1] hover:border-[#14634d]/40 dark:hover:border-[#50c49a]/40 hover:text-[#14634d] dark:hover:text-[#50c49a]"
          >
            <Key className="h-3.5 w-3.5 text-[#14634d] dark:text-[#50c49a]" /> Manage API Keys
          </button>
          <button
            onClick={() => onNavigateTab("webhooks")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] px-3.5 py-2 text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1] hover:border-[#14634d]/40 dark:hover:border-[#50c49a]/40 hover:text-[#14634d] dark:hover:text-[#50c49a]"
          >
            Configure Webhook URL
          </button>
          <button
            onClick={() => onNavigateTab("docs")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] px-3.5 py-2 text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1] hover:border-[#14634d]/40 dark:hover:border-[#50c49a]/40 hover:text-[#14634d] dark:hover:text-[#50c49a]"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#14634d] dark:text-[#50c49a]" /> Read Documentation
          </button>
        </div>
      </div>
    </div>
  );
}
