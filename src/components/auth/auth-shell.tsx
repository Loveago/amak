import Link from "next/link";
import { ArrowUpRight, Layers, Wallet, Store } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

const features = [
  { icon: Layers, title: "Data bundles", detail: "MTN, Telecel and AT Ghana" },
  { icon: Wallet, title: "Reseller wallet", detail: "Track funding and transactions" },
  { icon: Store, title: "Storefronts", detail: "Sell bundles through your own shop" },
];

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-dvh bg-[#f4f7f2] px-4 py-4 text-[#12251e] sm:px-8 sm:py-8 dark:bg-[#101c18] dark:text-[#f0f7f1]">
      <div className="mx-auto grid min-h-[calc(100dvh-2rem)] max-w-[1440px] overflow-hidden rounded-[2rem] border border-[#d9e3da] bg-white sm:min-h-[calc(100dvh-4rem)] lg:grid-cols-[1.1fr_1fr] dark:border-[#2b4539] dark:bg-[#172821]">
        <section className="relative isolate hidden flex-col justify-between overflow-hidden bg-[#102c24] p-10 text-white lg:flex xl:p-16">
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,#20785e,transparent_65%)]" />
          <div aria-hidden="true" className="absolute -right-40 -top-36 -z-10 size-[32rem] rounded-full border-[56px] border-white/5" />
          <BrandLogo size="lg" variant="dark" href="/" />
          <div className="max-w-lg py-14">
            <p className="text-sm font-semibold text-[#a5dec6]">For Ghanaian data resellers</p>
            <p className="mt-4 text-5xl font-semibold leading-[1.08] tracking-[-0.05em] xl:text-6xl">
              Run your data business from one place.
            </p>
            <ul className="mt-10 divide-y divide-white/15 border-y border-white/15">
              {features.map(({ icon: Icon, title, detail }) => (
                <li key={title} className="flex items-center gap-4 py-3.5">
                  <Icon aria-hidden="true" className="size-5 text-[#a5dec6]" />
                  <div>
                    <p className="text-sm font-semibold">{title}</p>
                    <p className="text-xs text-[#a5bdb0]">{detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <Link href="/store" className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-[#a5dec6] hover:text-white">
            Browse storefronts <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
        </section>

        <section className="flex flex-col justify-between px-6 py-7 sm:px-12">
          <div className="lg:invisible">
            <BrandLogo href="/" />
          </div>
          <div className="mx-auto w-full max-w-md py-9">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
            {subtitle && <p className="mt-2 text-sm text-[#496056] dark:text-[#a5bdb0]">{subtitle}</p>}
            <div className="mt-7">{children}</div>
          </div>
          <footer className="flex flex-wrap justify-center gap-x-5 gap-y-2 border-t border-[#d9e3da] pt-5 text-xs text-[#496056] dark:border-[#2b4539] dark:text-[#a5bdb0]">
            <Link href="/terms" className="hover:underline">Terms</Link>
            <Link href="/refund-policy" className="hover:underline">Refunds</Link>
            <Link href="/privacy" className="hover:underline">Privacy</Link>
            <Link href="/store" className="hover:underline lg:hidden">Storefronts</Link>
            <span>·</span>
            <span>Powered by Crazy Tech Enterprise</span>
          </footer>
        </section>
      </div>
    </main>
  );
}

export function AuthFooterLink({
  href,
  prompt,
  cta,
}: {
  href: string;
  prompt: string;
  cta: string;
}) {
  return (
    <p className="mt-6 border-t border-[#d9e3da] dark:border-[#2b4539] pt-4 text-center text-xs text-[#496056] dark:text-[#a5bdb0]">
      {prompt}{" "}
      <Link
        href={href}
        className="font-semibold text-[#14634d] hover:text-[#104c3c] dark:text-[#50c49a] dark:hover:text-[#a5dec6] underline-offset-4 hover:underline transition-colors"
      >
        {cta}
      </Link>
    </p>
  );
}
