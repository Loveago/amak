"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BrandLogo } from "@/components/brand-logo";
import {
  FileText,
  ShieldCheck,
  RotateCcw,
  Printer,
  ChevronRight,
  Clock,
  ArrowRight,
  ArrowLeft,
  Store,
} from "lucide-react";

interface LegalPageShellProps {
  currentSlug: "terms" | "refund-policy" | "privacy";
  title: string;
  badge: string;
  lastUpdated: string;
  description: string;
  children: React.ReactNode;
}

const LEGAL_TABS = [
  {
    slug: "terms" as const,
    href: "/terms",
    label: "Terms of Service",
    icon: FileText,
  },
  {
    slug: "refund-policy" as const,
    href: "/refund-policy",
    label: "Refund Policy",
    icon: RotateCcw,
  },
  {
    slug: "privacy" as const,
    href: "/privacy",
    label: "Privacy Policy",
    icon: ShieldCheck,
  },
];

function OriginStorefrontHeader() {
  const searchParams = useSearchParams();
  const fromSlug = searchParams?.get("from");
  const storeName = searchParams?.get("name");

  if (!fromSlug) {
    return (
      <Link
        href="/store"
        className="rounded-lg border border-[#d9e3da] bg-white px-3 py-1.5 text-xs font-semibold text-[#12251e] hover:bg-[#e8eee7] dark:border-[#2b4539] dark:bg-[#172821] dark:text-[#f0f7f1] dark:hover:bg-[#1d342a] transition-colors"
      >
        Storefront Directory
      </Link>
    );
  }

  const returnUrl = `/${fromSlug}`;

  return (
    <Link
      href={returnUrl}
      className="inline-flex items-center gap-1.5 rounded-lg border border-[#14634d]/30 bg-[#14634d]/10 px-3.5 py-1.5 text-xs font-semibold text-[#14634d] hover:bg-[#14634d]/15 dark:text-[#50c49a] dark:border-[#50c49a]/30 dark:bg-[#50c49a]/10 transition-colors"
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      <span>Back to {storeName || fromSlug}</span>
    </Link>
  );
}

function OriginStorefrontBanner() {
  const searchParams = useSearchParams();
  const fromSlug = searchParams?.get("from");
  const storeName = searchParams?.get("name");

  if (!fromSlug) return null;
  const returnUrl = `/${fromSlug}`;

  return (
    <div className="border-b border-[#14634d]/20 bg-[#14634d]/5 px-4 py-2.5 text-xs text-[#12251e] dark:border-[#50c49a]/20 dark:bg-[#50c49a]/10 dark:text-[#f0f7f1]">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Store className="h-4 w-4 text-[#14634d] dark:text-[#50c49a] shrink-0" />
          <span>
            Viewing customer terms &amp; conditions for <strong>{storeName || fromSlug}</strong> storefront.
          </span>
        </div>
        <Link
          href={returnUrl}
          className="inline-flex items-center gap-1 font-semibold text-[#14634d] hover:underline dark:text-[#50c49a] shrink-0"
        >
          <span>Return to Storefront</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}

function OriginStorefrontTabs({ currentSlug }: { currentSlug: "terms" | "refund-policy" | "privacy" }) {
  const searchParams = useSearchParams();
  const fromSlug = searchParams?.get("from");
  const storeName = searchParams?.get("name");

  const querySuffix = fromSlug
    ? `?from=${encodeURIComponent(fromSlug)}${storeName ? `&name=${encodeURIComponent(storeName)}` : ""}`
    : "";

  return (
    <div className="border-t border-[#d9e3da] bg-[#e8eee7]/70 dark:border-[#2b4539] dark:bg-[#101c18]/70">
      <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6 lg:px-8 no-scrollbar">
        {LEGAL_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentSlug === tab.slug;
          return (
            <Link
              key={tab.slug}
              href={`${tab.href}${querySuffix}`}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                isActive
                  ? "bg-[#14634d]/10 text-[#14634d] ring-1 ring-[#14634d]/25 dark:bg-[#50c49a]/15 dark:text-[#50c49a] dark:ring-[#50c49a]/30"
                  : "text-[#496056] hover:bg-[#d9e3da]/60 hover:text-[#12251e] dark:text-[#a5bdb0] dark:hover:bg-[#1d342a] dark:hover:text-[#f0f7f1]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function OriginStorefrontCtaCard() {
  const searchParams = useSearchParams();
  const fromSlug = searchParams?.get("from");
  const storeName = searchParams?.get("name");

  if (!fromSlug) return null;
  const returnUrl = `/${fromSlug}`;

  return (
    <div className="mt-8 rounded-xl border border-[#14634d]/25 bg-white p-6 sm:p-8 text-center space-y-3 dark:border-[#50c49a]/25 dark:bg-[#172821]">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#14634d]/10 text-[#14634d] dark:bg-[#50c49a]/15 dark:text-[#50c49a] border border-[#14634d]/20 dark:border-[#50c49a]/25">
        <Store className="h-6 w-6" />
      </div>
      <div>
        <h3 className="text-base font-bold text-[#12251e] dark:text-[#f0f7f1]">
          Ready to purchase from {storeName || fromSlug}?
        </h3>
        <p className="mt-1 text-xs sm:text-sm text-[#496056] dark:text-[#a5bdb0] max-w-md mx-auto">
          Return to the storefront anytime to pick your data package and complete your instant Mobile Money checkout.
        </p>
      </div>
      <div className="pt-2 flex justify-center">
        <Link
          href={returnUrl}
          className="inline-flex items-center gap-2 rounded-lg bg-[#14634d] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#104c3c] dark:bg-[#50c49a] dark:hover:bg-[#20785e] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to {storeName || fromSlug} Storefront</span>
        </Link>
      </div>
    </div>
  );
}

export function LegalPageShell({
  currentSlug,
  title,
  badge,
  lastUpdated,
  description,
  children,
}: LegalPageShellProps) {
  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7f2] text-[#12251e] dark:bg-[#101c18] dark:text-[#f0f7f1] flex flex-col justify-between">
      {/* Top Header Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#d9e3da] bg-white/95 backdrop-blur-md dark:border-[#2b4539] dark:bg-[#172821]/95 print:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link
              href="/store"
              className="flex items-center gap-2 group transition-transform hover:scale-[1.01] active:scale-[0.99]"
            >
              <BrandLogo size="sm" showTagline={true} />
            </Link>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#496056] dark:text-[#a5bdb0]">
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="font-semibold text-[#12251e] dark:text-[#f0f7f1]">
                Legal &amp; Compliance
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={handlePrint}
              type="button"
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-[#d9e3da] bg-white px-3 py-1.5 text-xs font-semibold text-[#12251e] hover:bg-[#e8eee7] dark:border-[#2b4539] dark:bg-[#172821] dark:text-[#f0f7f1] dark:hover:bg-[#1d342a] transition-colors"
              title="Print document"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>
            <Suspense fallback={null}>
              <OriginStorefrontHeader />
            </Suspense>
            <Link
              href="/login"
              className="rounded-lg border border-[#d9e3da] bg-[#e8eee7] px-3 py-1.5 text-xs font-semibold text-[#12251e] hover:bg-[#d9e3da] dark:border-[#2b4539] dark:bg-[#1d342a] dark:text-[#f0f7f1] dark:hover:bg-[#2b4539] transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="hidden sm:inline-flex rounded-lg bg-[#14634d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#104c3c] dark:bg-[#50c49a] dark:hover:bg-[#20785e] transition-colors"
            >
              Register
            </Link>
          </div>
        </div>

        {/* Policy Tab Switcher */}
        <Suspense fallback={null}>
          <OriginStorefrontTabs currentSlug={currentSlug} />
        </Suspense>
      </header>

      {/* Origin Storefront Banner if navigated from a storefront */}
      <Suspense fallback={null}>
        <OriginStorefrontBanner />
      </Suspense>

      {/* Hero Header */}
      <div className="relative z-10 border-b border-[#d9e3da] bg-white px-4 py-10 sm:px-6 lg:px-8 dark:border-[#2b4539] dark:bg-[#172821]">
        <div className="mx-auto max-w-4xl text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mb-3">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#14634d]/25 bg-[#14634d]/10 px-2.5 py-1 text-xs font-semibold text-[#14634d] dark:border-[#50c49a]/30 dark:bg-[#50c49a]/15 dark:text-[#50c49a]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {badge}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#d9e3da] bg-[#e8eee7] px-2.5 py-1 text-xs font-medium text-[#496056] dark:border-[#2b4539] dark:bg-[#1d342a] dark:text-[#a5bdb0]">
              <Clock className="h-3 w-3 text-[#D97706] dark:text-[#F59E0B]" />
              {lastUpdated}
            </span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-[#12251e] sm:text-4xl lg:text-5xl dark:text-[#f0f7f1]">
            {title}
          </h1>

          <p className="mt-3 text-sm sm:text-base text-[#496056] leading-relaxed max-w-3xl dark:text-[#a5bdb0]">
            {description}
          </p>
        </div>
      </div>

      {/* Document Content */}
      <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-xl border border-[#d9e3da] bg-white p-6 sm:p-10 dark:border-[#2b4539] dark:bg-[#172821]">
          {children}
        </div>

        {/* Quick Contact & Escalation Box */}
        {/* Return to Origin Storefront CTA Card */}
        <Suspense fallback={null}>
          <OriginStorefrontCtaCard />
        </Suspense>
      </main>

      {/* Global Footer */}
      <footer className="relative z-10 border-t border-[#d9e3da] bg-white px-4 py-8 sm:px-6 lg:px-8 text-xs text-[#496056] dark:border-[#2b4539] dark:bg-[#172821] dark:text-[#a5bdb0] print:hidden">
        <div className="mx-auto max-w-7xl flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="font-semibold text-[#12251e] dark:text-[#f0f7f1]">
              AMAK © 2026
            </span>
            <span>·</span>
            <span>Powered by Crazy Tech Enterprise</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-xs">
            <Link
              href="/terms"
              className={`hover:text-[#14634d] dark:hover:text-[#50c49a] transition-colors ${
                currentSlug === "terms" ? "font-semibold text-[#14634d] dark:text-[#50c49a]" : ""
              }`}
            >
              Terms of Service
            </Link>
            <span>·</span>
            <Link
              href="/refund-policy"
              className={`hover:text-[#14634d] dark:hover:text-[#50c49a] transition-colors ${
                currentSlug === "refund-policy" ? "font-semibold text-[#14634d] dark:text-[#50c49a]" : ""
              }`}
            >
              Refund Policy
            </Link>
            <span>·</span>
            <Link
              href="/privacy"
              className={`hover:text-[#14634d] dark:hover:text-[#50c49a] transition-colors ${
                currentSlug === "privacy" ? "font-semibold text-[#14634d] dark:text-[#50c49a]" : ""
              }`}
            >
              Privacy Policy
            </Link>
            <span>·</span>
            <span className="inline-flex items-center gap-1 font-medium text-[#15803D] dark:text-[#22C55E]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Paystack PCI-DSS Secured
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
