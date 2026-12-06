"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import type { GrandTechAfaPrice } from "@/lib/provider-apis/grandtech-afa";

const endpoint = "/api/admin/provider-apis/grandtech-afa";

type SavedSetup = { keyConfigured: boolean; priceId: string };

export function GrandTechAfaSettings() {
  const [saved, setSaved] = useState<SavedSetup>({ keyConfigured: false, priceId: "" });
  const [apiKey, setApiKey] = useState("");
  const [tiers, setTiers] = useState<GrandTechAfaPrice[]>([]);
  const [priceId, setPriceId] = useState("");
  const [pending, setPending] = useState<"load" | "fetch" | "save" | null>("load");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal });
        if (!response.ok) throw new Error("Could not load GrandTech AFA settings.");
        setSaved(await response.json());
      } catch (error) {
        if (!controller.signal.aborted) setError((error as Error).message);
      } finally {
        if (!controller.signal.aborted) setPending(null);
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  async function fetchTiers() {
    setPending("fetch");
    setTiers([]);
    setPriceId("");
    setError("");
    setNotice("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not fetch GrandTech AFA prices.");
      const available: GrandTechAfaPrice[] = result.tiers;
      setTiers(available);
      if (available.length === 1) setPriceId(available[0].id);
      else if (!apiKey.trim() && available.some(({ id }) => id === saved.priceId)) setPriceId(saved.priceId);
      if (!available.length) setNotice("GrandTech returned no AFA price tiers for this key.");
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setPending(null);
    }
  }

  async function save() {
    setPending("save");
    setError("");
    setNotice("");
    try {
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey, priceId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save GrandTech AFA settings.");
      setSaved(result);
      setApiKey("");
      setNotice("GrandTech AFA settings saved.");
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setPending(null);
    }
  }

  return (
    <section aria-labelledby="grandtech-afa-heading" className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div>
        <h3 id="grandtech-afa-heading" className="text-base font-semibold">GrandTech AFA</h3>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Fetch the AFA pricing for your GrandTech account and choose the tier AMAK should use for paid registrations.
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1 space-y-1.5">
          <Label htmlFor="grandtech-afa-key">GrandTech API key</Label>
          <Input
            id="grandtech-afa-key"
            type="password"
            autoComplete="off"
            placeholder={saved.keyConfigured ? "Key configured · enter to replace" : "Enter your GrandTech key"}
            value={apiKey}
            maxLength={512}
            disabled={Boolean(pending)}
            onChange={(event) => {
              setApiKey(event.target.value);
              setTiers([]);
              setPriceId("");
              setError("");
              setNotice("");
            }}
          />
        </div>
        <Button variant="outline" disabled={Boolean(pending) || (!apiKey.trim() && !saved.keyConfigured)} onClick={fetchTiers}>
          {pending === "fetch" ? "Fetching…" : "Fetch price tiers"}
        </Button>
      </div>

      {tiers.length > 0 && (
        <div className="space-y-2">
          <Label htmlFor="grandtech-afa-tier">AFA price tier</Label>
          <select
            id="grandtech-afa-tier"
            className="block h-9 w-full rounded-md border border-slate-200 bg-transparent px-3 text-sm dark:border-slate-700"
            value={priceId}
            disabled={Boolean(pending)}
            onChange={(event) => setPriceId(event.target.value)}
          >
            <option value="">Choose a tier</option>
            {tiers.map((tier) => <option key={tier.id} value={tier.id}>{tier.name} ({tier.amount})</option>)}
          </select>
          {priceId && priceId !== saved.priceId && (
            <p className="break-all text-xs text-slate-600 dark:text-slate-400">
              Selected price ID <code>{priceId}</code>
            </p>
          )}
        </div>
      )}

      {saved.priceId && (
        <p className="break-all text-xs text-slate-600 dark:text-slate-400">
          Active price ID <code>{saved.priceId}</code>
        </p>
      )}
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{error}</p>}
      {notice && <p role="status" className="text-sm text-slate-600 dark:text-slate-400">{notice}</p>}

      <Button disabled={Boolean(pending) || !priceId} onClick={save}>
        {pending === "save" ? "Saving…" : "Save GrandTech setup"}
      </Button>
    </section>
  );
}
