import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/auth";
import { syncElitnutOrder, syncGrandTechOrder, syncDataHubNetOrder, syncBigwindataOrder, syncGhconnectOrder, syncBigwinTelecelOrder } from "@/lib/provider-apis/router";
import { handleRouteError } from "@/lib/api-helpers";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireStaff();

    const inFlightOrders = await prisma.order.findMany({
      where: {
        status: { in: ["PENDING", "PROCESSING"] },
        OR: [
          { providerReference: { startsWith: "ELITNUT:" } },
          { providerReference: { startsWith: "GRANDTECH:" } },
          { providerReference: { startsWith: "DATAHUBNET:" } },
          { providerReference: { startsWith: "BIGWIN:" } },
          { providerReference: { startsWith: "GHC:" } },
          { providerReference: { startsWith: "BWTEL:" } },
        ],
      },
      take: 100,
      orderBy: { updatedAt: "asc" },
    });

    let updated = 0;
    let checked = 0;
    const results: Array<{ orderId: number; status: string; changed: boolean }> = [];

    for (const order of inFlightOrders) {
      checked++;
      let res: { changed: boolean; newStatus?: string; error?: string };
      if (order.providerReference?.startsWith("ELITNUT:")) {
        res = await syncElitnutOrder(order, `Manual sync by ${actor.email}`, { forceCheck: true });
      } else if (order.providerReference?.startsWith("GRANDTECH:")) {
        res = await syncGrandTechOrder(order, `Manual sync by ${actor.email}`, { forceCheck: true });
      } else if (order.providerReference?.startsWith("DATAHUBNET:")) {
        res = await syncDataHubNetOrder(order, `Manual sync by ${actor.email}`, { forceCheck: true });
      } else if (order.providerReference?.startsWith("BWTEL:")) {
        res = await syncBigwinTelecelOrder(order, `Manual sync by ${actor.email}`, { forceCheck: true });
      } else if (order.providerReference?.startsWith("GHC:")) {
        res = await syncGhconnectOrder(order, `Manual sync by ${actor.email}`, { forceCheck: true });
      } else if (order.providerReference?.startsWith("BIGWIN:")) {
        res = await syncBigwindataOrder(order, `Manual sync by ${actor.email}`, { forceCheck: true });
      } else {
        res = { changed: false };
      }
      if (res.changed) updated++;
      results.push({
        orderId: order.id,
        status: res.newStatus || (res.error ? `Error: ${res.error}` : order.status),
        changed: res.changed,
      });
    }

    return NextResponse.json({
      success: true,
      checked,
      updated,
      results,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
