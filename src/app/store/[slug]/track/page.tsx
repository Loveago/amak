import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { TrackForm } from "./track-form";
import { ArrowLeft, Clock, ShieldCheck, Zap, HelpCircle } from "lucide-react";
import { storeHref } from "@/components/store/brands";

export const dynamic = "force-dynamic";

export default async function TrackPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const storefront = await prisma.storefront.findUnique({
    where: { slug },
    select: { name: true, status: true },
  });
  const enabled = storefront?.status === "ENABLED";

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16">
      {/* Breadcrumb Navigation */}
      <div className="py-4 text-xs font-mono">
        <Link
          href={storeHref(slug)}
          className="inline-flex items-center gap-1.5 font-semibold text-[#496056] dark:text-[#a5bdb0] hover:text-[#14634d] dark:hover:text-[#50c49a] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-[#14634d] dark:text-[#50c49a]" />
          Back to {storefront?.name || "Store"}
        </Link>
      </div>

      {/* Hero Tracking Terminal Header */}
      <div className="text-center pt-4 pb-8 space-y-3">
        <div className="inline-flex items-center gap-2 rounded-md border border-[#14634d]/25 dark:border-[#50c49a]/30 bg-[#14634d]/10 dark:bg-[#50c49a]/10 px-3 py-1 text-xs font-semibold text-[#14634d] dark:text-[#79d4b0]">
          <Clock className="h-3.5 w-3.5 text-[#14634d] dark:text-[#50c49a]" />
          Carrier Dispatch Verification Console
        </div>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#12251e] dark:text-[#f0f7f1]">
          Track Your Bundle Delivery
        </h1>
        <p className="mx-auto max-w-lg text-xs sm:text-sm text-[#496056] dark:text-[#a5bdb0]">
          Check real-time SIM crediting status using your recipient phone number, order ID, or Paystack payment reference.
        </p>
      </div>

      {/* Main Terminal Frame */}
      {enabled ? (
        <div className="relative overflow-hidden rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] p-6 sm:p-8 shadow-sm">
          <TrackForm slug={slug} />
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] p-12 text-center text-sm text-[#496056] dark:text-[#a5bdb0]">
          This store is not accepting orders at this time.
        </div>
      )}

      {/* USSD Network Verification Guidelines */}
      <div className="mt-6 rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <HelpCircle className="h-4 w-4 text-[#14634d] dark:text-[#50c49a]" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#12251e] dark:text-[#f0f7f1]">
            How to verify non-expiry data on your handset
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#e8eee7] dark:bg-[#1d342a] p-3.5">
            <span className="font-bold text-[#D97706] dark:text-[#F59E0B] block mb-1">MTN Ghana</span>
            <span className="text-[#496056] dark:text-[#a5bdb0]">Dial <code className="font-mono font-semibold text-[#12251e] dark:text-[#f0f7f1] bg-white dark:bg-[#172821] border border-[#d9e3da] dark:border-[#2b4539] px-1.5 py-0.5 rounded">*124#</code> to inspect bundle balance.</span>
          </div>
          <div className="rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#e8eee7] dark:bg-[#1d342a] p-3.5">
            <span className="font-bold text-rose-600 dark:text-rose-400 block mb-1">Telecel Ghana</span>
            <span className="text-[#496056] dark:text-[#a5bdb0]">Dial <code className="font-mono font-semibold text-[#12251e] dark:text-[#f0f7f1] bg-white dark:bg-[#172821] border border-[#d9e3da] dark:border-[#2b4539] px-1.5 py-0.5 rounded">*126#</code> or check the Telecel Play app.</span>
          </div>
          <div className="rounded-lg border border-[#d9e3da] dark:border-[#2b4539] bg-[#e8eee7] dark:bg-[#1d342a] p-3.5">
            <span className="font-bold text-[#14634d] dark:text-[#79d4b0] block mb-1">AT Ghana</span>
            <span className="text-[#496056] dark:text-[#a5bdb0]">Dial <code className="font-mono font-semibold text-[#12251e] dark:text-[#f0f7f1] bg-white dark:bg-[#172821] border border-[#d9e3da] dark:border-[#2b4539] px-1.5 py-0.5 rounded">*504#</code> to inspect bundle balance.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
