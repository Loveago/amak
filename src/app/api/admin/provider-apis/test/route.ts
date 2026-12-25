import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { ElitnutClient, ElitnutHttpError } from "@/lib/provider-apis/elitnut";
import { GrandTechClient, GrandTechHttpError } from "@/lib/provider-apis/grandtech";
import { DataHubNetClient, DataHubNetHttpError } from "@/lib/provider-apis/datahubnet";
import { getProviderRoutingConfig } from "@/lib/provider-apis/router";
import { apiError, handleRouteError } from "@/lib/api-helpers";

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const body = await request.json();
    const config = await getProviderRoutingConfig();
    const provider = typeof body?.provider === "string" ? body.provider.trim().toUpperCase() : "ELITNUT";

    if (provider === "DATAHUBNET") {
      const key = (typeof body?.apiKey === "string" && body.apiKey.trim()) || config.datahubnet.apiKey;
      if (!key) return apiError(400, "Enter your DataHubNet API key first.");

      try {
        const result = await new DataHubNetClient(key).balance();
        return NextResponse.json({ success: true, payload: result.payload });
      } catch (error) {
        return apiError(502, error instanceof DataHubNetHttpError ? error.message : "DataHubNet could not be reached.");
      }
    }

    if (provider === "GRANDTECH") {
      const key = (typeof body?.apiKey === "string" && body.apiKey.trim()) || config.grandtech.apiKey;
      if (!key) return apiError(400, "Enter your GrandCodes API key first.");

      try {
        const result = await new GrandTechClient(key).balance();
        return NextResponse.json({ success: true, payload: result.payload });
      } catch (error) {
        return apiError(502, error instanceof GrandTechHttpError ? error.message : "GrandCodes could not be reached.");
      }
    }

    const key = (typeof body?.apiKey === "string" && body.apiKey.trim()) || config.elitnut.apiKey;
    if (!key) return apiError(400, "Enter your Elitnut API key first.");

    try {
      await new ElitnutClient(key).history("MTN");
      return NextResponse.json({ success: true });
    } catch (error) {
      return apiError(502, error instanceof ElitnutHttpError ? error.message : "Elitnut could not be reached.");
    }
  } catch (error) {
    return handleRouteError(error);
  }
}
