import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleRouteError, apiError } from "@/lib/api-helpers";
import { requestAffiliateWithdrawal } from "@/lib/affiliate";

const amount = z.number().finite().min(5).max(Number.MAX_SAFE_INTEGER / 100);
const withdrawalSchema = z.discriminatedUnion("payoutMethod", [
  z.object({ payoutMethod: z.literal("MAIN_WALLET"), amount }),
  z.object({
    payoutMethod: z.literal("MOMO"), amount,
    network: z.enum(["MTN", "TELECEL", "AIRTELTIGO"]),
    momoNumber: z.string().trim().regex(/^0\d{9}$/),
    accountName: z.string().trim().min(2).max(120),
  }),
]);

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = withdrawalSchema.parse(await request.json());

    const withdrawal = await requestAffiliateWithdrawal(user.id, body);

    return NextResponse.json({
      success: true,
      withdrawal,
    });
  } catch (err: any) {
    if (err.message && (err.message.includes("Insufficient") || err.message.includes("requires") || err.message.includes("pending withdrawal"))) {
      return apiError(400, err.message);
    }
    return handleRouteError(err);
  }
}
