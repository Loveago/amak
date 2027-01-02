import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { fromPesewas, syncStorefrontProducts } from "@/lib/storefront";
import { getOrderAvailabilityStatus } from "@/lib/orders";
import { getNetworkAvailabilityState } from "@/lib/network-availability";
import { getAfaSettings } from "@/lib/afa";
import { NETWORK_ORDER, storeHref } from "@/components/store/brands";
import { buildWhatsAppLink } from "@/lib/storefront-utils";
import { StorefrontPortal } from "@/components/store/storefront-portal";
import { getNetworkValidity } from "@/lib/types";
import { getActivePopupAnnouncement } from "@/lib/popup-announcement";

export const dynamic = "force-dynamic";

export default async function PublicStorePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ payment?: string; reference?: string; afa?: string }>;
}) {
  const { slug } = await params;
  const { payment, reference, afa } = await searchParams;

  const [
    storefront,
    featureSetting,
    availability,
    afaSettings,
    validitySetting,
    customCategoriesSetting,
    activePackageNetworks,
    networkAvailabilityState,
    popupAnnouncement,
  ] = await Promise.all([
    prisma.storefront.findUnique({ where: { slug } }),
    prisma.systemSetting.findUnique({ where: { key: "storefront_feature_enabled" } }),
    getOrderAvailabilityStatus(),
    getAfaSettings(),
    prisma.systemSetting.findUnique({ where: { key: "network_validity_labels" } }),
    prisma.systemSetting.findUnique({ where: { key: "custom_package_categories" } }),
    prisma.dataPackage.findMany({
      where: { active: true },
      select: { network: true },
      distinct: ["network"],
    }),
    getNetworkAvailabilityState(),
    getActivePopupAnnouncement(),
  ]);
  if (!storefront || storefront.status !== "ENABLED") notFound();

  let customCategories: string[] = [];
  if (customCategoriesSetting?.value) {
    try {
      const parsed = JSON.parse(customCategoriesSetting.value);
      if (Array.isArray(parsed)) {
        customCategories = parsed.filter((c): c is string => typeof c === "string" && c.trim().length > 0);
      }
    } catch {
      // ignore invalid JSON
    }
  }

  let validityMap: Record<string, string> = {};
  if (validitySetting?.value) {
    try {
      const parsed = JSON.parse(validitySetting.value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        validityMap = parsed as Record<string, string>;
      }
    } catch {
      // ignore invalid JSON
    }
  }

  const effectiveWhatsApp = storefront.whatsapp || storefront.phone || null;
  if (!availability.available) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-xl border border-[#d9e3da] dark:border-[#2b4539] bg-white dark:bg-[#172821] p-8 sm:p-10 shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-[#D97706]/10 text-[#D97706] dark:text-[#F59E0B] border border-[#D97706]/25">
            <Clock className="h-7 w-7" />
          </div>
          <span className="mt-5 inline-flex items-center gap-2 rounded-md border border-[#D97706]/30 bg-[#D97706]/10 px-3 py-1 text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D97706] dark:bg-[#F59E0B]" />
            {availability.reason === "scheduled_offline" ? "Scheduled Off-Hours (GMT+0)" : "Ordering Temporarily Paused"}
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#12251e] dark:text-[#f0f7f1]">
            {storefront.name} is Currently Offline
          </h1>
          <p className="mt-2.5 text-sm text-[#496056] dark:text-[#a5bdb0]">
            {availability.message}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={storeHref(slug, "track")}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#14634d] hover:bg-[#104c3c] dark:bg-[#50c49a] dark:hover:bg-[#20785e] px-5 text-xs font-semibold text-white transition-colors"
            >
              <Clock className="h-4 w-4" />
              Track Existing Order
            </Link>
          </div>
        </div>
      </div>
    );
  }
  if (featureSetting?.value === "false") {
    return (
      <div className="mx-auto mt-20 max-w-md p-8 text-center bg-white rounded-3xl border border-slate-200 shadow-xl">
        <h2 className="text-xl font-black text-slate-900">Storefronts Temporarily Paused</h2>
        <p className="mt-2 text-xs text-slate-500">
          Reseller storefront orders are currently paused by administration for scheduled maintenance. Please check back soon.
        </p>
      </div>
    );
  }

  if (!storefront.isActive) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 sm:p-12 shadow-xl">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200">
            <Clock className="h-8 w-8" />
          </div>
          <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-amber-100 px-3.5 py-1 text-xs font-bold text-amber-800">
            <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
            Store Taking a Break
          </span>
          <h1 className="mt-4 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            {storefront.name} is Temporarily Paused
          </h1>
          <p className="mt-3 text-sm text-slate-500">
            {storefront.description || "The store owner has temporarily paused new orders. Please check back shortly."}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={storeHref(slug, "track")}
              className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#1a56db] px-6 text-sm font-bold text-white shadow-md hover:bg-[#1546b3] transition"
            >
              <Clock className="h-4 w-4" />
              Track existing order
            </Link>
            {effectiveWhatsApp && (
              <a
                href={buildWhatsAppLink(effectiveWhatsApp) || "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                Chat on WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  await syncStorefrontProducts(storefront.id);

  const products = await prisma.storefrontProduct.findMany({
    where: { storefrontId: storefront.id, isActive: true, dataPackage: { active: true } },
    include: { dataPackage: true },
  });

  const seenNetworks = new Set<string>(NETWORK_ORDER);
  const extraNetworks = Array.from(
    new Set(products.map((p) => p.dataPackage.network).filter((n) => !seenNetworks.has(n)))
  );
  const orderedNetworks: string[] = [...NETWORK_ORDER, ...extraNetworks];

  const groups = orderedNetworks
    .map((network) => {
      const items = products.filter((p) => p.dataPackage.network === network);
      if (items.length === 0) return null;
      return {
        network,
        count: items.length,
        min: Math.min(...items.map((p) => fromPesewas(p.sellingPrice))),
      };
    })
    .filter((g): g is NonNullable<typeof g> => g !== null);

  return (
    <div>
      {/* Payment Feedback Banner */}
      {payment && (
        <div className="mx-auto max-w-xl px-4 pt-3">
          <div
            className={`rounded-2xl px-4 py-3 text-xs font-bold border ${
              payment === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            {payment === "success"
              ? `✓ Payment verified! Your bundle is being dispatched to the number you provided.${reference ? ` (Ref: ${reference})` : ""}`
              : "Payment could not be completed. If your Mobile Money was debited, please contact support on WhatsApp with your payment reference."}
          </div>
        </div>
      )}

      {/* AFA Payment Feedback Banner */}
      {afa && (
        <div className="mx-auto max-w-xl px-4 pt-3">
          <div
            className={`rounded-2xl px-4 py-3 text-xs font-bold border ${
              afa === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            {afa === "success"
              ? `✓ AFA Registration payment verified! Your registration has been submitted for processing.${reference ? ` (Ref: ${reference})` : ""}`
              : "AFA Registration payment could not be completed. Please contact support on WhatsApp with your reference."}
          </div>
        </div>
      )}

      {/* ── IMMERSIVE STOREFRONT PORTAL (MATCHING SCREENSHOT) ────────────────── */}
      <StorefrontPortal
        storefront={{
          id: storefront.id,
          name: storefront.name,
          slug: storefront.slug,
          description: storefront.description,
          phone: storefront.phone,
          whatsapp: effectiveWhatsApp,
          whatsappGroupLink: storefront.whatsappGroupLink,
          logoUrl: storefront.logoUrl,
          reviewsEnabled: storefront.reviewsEnabled ?? true,
          afaEnabled: afaSettings.enabled && storefront.afaEnabled,
          afaPriceGHS:
            storefront.afaPricePesewas && storefront.afaPricePesewas >= afaSettings.feePesewas
              ? fromPesewas(storefront.afaPricePesewas)
              : afaSettings.feeGHS,
        }}
        products={products.map((p) => ({
          packageId: p.packageId,
          gbAmount: p.dataPackage.gbAmount,
          name: p.dataPackage.name,
          price: fromPesewas(p.sellingPrice),
          network: p.dataPackage.network,
          validity: getNetworkValidity(p.dataPackage.network, validityMap),
        }))}
        availableNetworks={Array.from(
          new Set([
            ...groups.map((g) => g.network),
            "MTN OBOLO",
            ...customCategories,
            ...activePackageNetworks.map((p) => p.network),
          ])
        )}
        networkAvailability={networkAvailabilityState.networks}
        networkReasons={networkAvailabilityState.reasons}
        popupAnnouncement={popupAnnouncement}
      />
    </div>
  );
}
