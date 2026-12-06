import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { redirect } from "next/navigation";
import { ArrowRight, Search, ShieldCheck, Store, Zap, Radio } from "lucide-react";

export const metadata: Metadata = {
  title: "Storefront Directory | AMAK",
  description:
    "Look up a verified AMAK merchant storefront to purchase instant MTN, Telecel, and AirtelTigo data bundles.",
  icons: {
    icon: [
      { url: "/store/icon.svg", type: "image/svg+xml" },
      { url: "/store/favicon.ico", sizes: "any" },
      { url: "/store/icon.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/store/apple-icon.svg", type: "image/svg+xml" },
      { url: "/store/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default async function StorefrontIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string }>;
}) {
  const params = await searchParams;
  const rawSlug = typeof params.slug === "string" ? params.slug.trim().toLowerCase() : "";
  const cleanSlug = rawSlug.replace(/[^a-z0-9-]/g, "");

  if (cleanSlug) {
    redirect(`/store/${cleanSlug}`);
  }

  return (
    <main className="min-h-screen bg-[#f4f7f2] dark:bg-[#101c18] text-[#12251e] dark:text-[#f0f7f1] flex flex-col justify-between px-4 py-8 sm:px-6 selection:bg-[#14634d] selection:text-white">
      {/* Top Bar */}
      <header className="mx-auto w-full max-w-2xl flex items-center justify-between pb-6 border-b border-[#d9e3da] dark:border-[#2b4539]">
        <BrandLogo href="/store" showTagline={false} />

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] px-3 py-1.5 text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1] hover:bg-[#e8eee7] dark:hover:bg-[#1d342a] transition-colors"
          >
            Merchant Login
          </Link>
        </div>
      </header>

      {/* Main Directory Lookup Card */}
      <div className="mx-auto w-full max-w-2xl py-10 sm:py-14 space-y-8">
        <section className="relative isolate overflow-hidden rounded-3xl bg-[#102c24] p-6 text-white sm:p-10">
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,#20785e,transparent_68%)]" />
          <h1 className="text-3xl font-bold tracking-[-0.04em] sm:text-5xl">
            Find a storefront
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#c2decd]">
            Enter the merchant’s store handle to buy a data bundle or track an order.
          </p>
        </section>

        <section className="rounded-2xl border border-[#d9e3da] bg-white p-5 sm:p-7 dark:border-[#2b4539] dark:bg-[#172821]">
          <form method="GET" action="/store" className="space-y-3">
            <label
              htmlFor="store-slug-input"
              className="block text-xs font-semibold text-[#12251e] dark:text-[#f0f7f1]"
            >
              Store handle
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex flex-1 items-center rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#f4f7f2] dark:bg-[#101c18] focus-within:border-[#14634d] dark:focus-within:border-[#50c49a] transition-colors">
                <span className="pl-3 pr-1.5 text-xs font-mono text-[#496056] dark:text-[#a5bdb0] select-none shrink-0">
                  /store/
                </span>
                <input
                  id="store-slug-input"
                  name="slug"
                  type="text"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="merchant-name"
                  className="w-full bg-transparent py-2.5 pr-3 text-sm font-mono text-[#12251e] dark:text-[#f0f7f1] placeholder:text-[#496056]/60 dark:placeholder:text-[#a5bdb0]/50 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#14634d] hover:bg-[#104c3c] dark:bg-[#50c49a] dark:hover:bg-[#a5dec6] dark:text-[#102c24] px-5 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer shrink-0"
              >
                <Search className="h-4 w-4" />
                <span>Visit Storefront</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[11px] text-[#496056] dark:text-[#a5bdb0]">
              Use lowercase letters, numbers, and hyphens (for example: <span className="font-mono text-[#12251e] dark:text-[#f0f7f1]">accra-data</span>).
            </p>
          </form>
        </section>

        {/* Platform Highlights */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] p-4 space-y-1.5">
            <div className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#14634d]/10 text-[#14634d] dark:bg-[#50c49a]/15 dark:text-[#50c49a]">
              <Zap className="h-4 w-4" />
            </div>
            <h2 className="text-xs font-bold text-[#12251e] dark:text-[#f0f7f1]">
              Automated Dispatch
            </h2>
            <p className="text-xs text-[#496056] dark:text-[#a5bdb0] leading-relaxed">
              Direct SIM crediting across MTN, Telecel, and AirtelTigo networks.
            </p>
          </div>

          <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] p-4 space-y-1.5">
            <div className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#D97706]/10 text-[#D97706] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <h2 className="text-xs font-bold text-[#12251e] dark:text-[#f0f7f1]">
              Verified Mobile Money
            </h2>
            <p className="text-xs text-[#496056] dark:text-[#a5bdb0] leading-relaxed">
              Instant Paystack MoMo clearing with 256-bit encrypted checkout.
            </p>
          </div>

          <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] p-4 space-y-1.5">
            <div className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#15803D]/10 text-[#15803D] dark:bg-[#22C55E]/15 dark:text-[#22C55E]">
              <Radio className="h-4 w-4" />
            </div>
            <h2 className="text-xs font-bold text-[#12251e] dark:text-[#f0f7f1]">
              Live Order Telemetry
            </h2>
            <p className="text-xs text-[#496056] dark:text-[#a5bdb0] leading-relaxed">
              Track every bundle delivery in real time by phone or reference ID.
            </p>
          </div>
        </section>

        {/* Merchant CTA */}
        <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-[#e8eee7] dark:bg-[#1d342a] px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-center sm:text-left">
            <p className="text-xs font-bold text-[#12251e] dark:text-[#f0f7f1]">
              Want to launch your own data storefront?
            </p>
            <p className="text-[11px] text-[#496056] dark:text-[#a5bdb0]">
              Create a AMAK merchant account and start selling in minutes.
            </p>
          </div>
          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] px-3.5 py-2 text-xs font-semibold text-[#14634d] dark:text-[#50c49a] hover:bg-[#f4f7f2] dark:hover:bg-[#172821]/80 transition-colors shrink-0"
          >
            <span>Open a Storefront</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Footer */}
      <footer className="mx-auto w-full max-w-2xl pt-6 border-t border-[#d9e3da] dark:border-[#2b4539] text-xs text-[#496056] dark:text-[#a5bdb0]">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <span className="font-medium">
            AMAK Storefronts © {new Date().getFullYear()} · Powered by Crazy Tech Enterprise
          </span>
          <div className="flex items-center gap-3">
            <Link href="/terms" className="hover:text-[#12251e] dark:hover:text-[#f0f7f1] transition-colors">
              Terms
            </Link>
            <span>·</span>
            <Link href="/refund-policy" className="hover:text-[#12251e] dark:hover:text-[#f0f7f1] transition-colors">
              Refunds
            </Link>
            <span>·</span>
            <Link href="/privacy" className="hover:text-[#12251e] dark:hover:text-[#f0f7f1] transition-colors">
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
