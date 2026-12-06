import { PrismaClient } from "@prisma/client";

type LegacyUser = {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  phone: string | null;
  role: "ADMIN" | "AGENT";
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  slug: string | null;
  referralCode: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type DirectReferral = { childId: string; parentId: string };

function getUrls() {
  const source = new URL(process.env.LEGACY_DATABASE_URL ?? "");
  const target = new URL(process.env.REHEARSAL_DATABASE_URL ?? "");
  if (!["postgresql:", "postgres:"].includes(source.protocol) ||
      !["postgresql:", "postgres:"].includes(target.protocol) ||
      !["localhost", "127.0.0.1", "[::1]"].includes(target.hostname) ||
      target.pathname !== "/amak_migration_rehearsal" ||
      source.pathname === target.pathname) {
    throw new Error("Use a separate loopback PostgreSQL database named amak_migration_rehearsal.");
  }
  return { source, target };
}

async function run() {
  const { source, target } = getUrls();
  const legacy = new PrismaClient({ datasourceUrl: source.toString() });
  const rehearsal = new PrismaClient({ datasourceUrl: target.toString() });

  try {
    const snapshot = await legacy.$transaction(async (tx) => {
      await tx.$executeRaw`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY`;
      const users = await tx.$queryRaw<LegacyUser[]>`
        SELECT id, email, "passwordHash", name, phone, role::text, status::text,
               slug, "referralCode", "createdAt", "updatedAt" FROM "User" ORDER BY id
      `;
      const referrals = await tx.$queryRaw<DirectReferral[]>`
        SELECT "childId", "parentId" FROM "Referral" WHERE level = 1
      `;
      return { users, referrals };
    });

    const exactEmails = new Set<string>();
    const normalizedCounts = new Map<string, number>();
    const codes = new Set<string>();
    const ids = new Set(snapshot.users.map(({ id }) => id));
    const direct = new Map<string, string>();
    for (const { childId, parentId } of snapshot.referrals) {
      if (!ids.has(childId) || !ids.has(parentId) || direct.has(childId)) {
        throw new Error("Invalid or conflicting legacy direct referral. No import performed.");
      }
      direct.set(childId, parentId);
    }
    for (const user of snapshot.users) {
      const email = user.email.trim();
      const normalized = email.toLowerCase();
      const code = (user.referralCode?.trim() || user.slug?.trim() || "").toUpperCase();
      if (
        email !== user.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || exactEmails.has(email)
        || !/^\$2[aby]\$\d{2}\$/.test(user.passwordHash) || (code && codes.has(code))
      ) throw new Error("An account has an invalid or conflicting identifier. No import performed.");
      exactEmails.add(email);
      normalizedCounts.set(normalized, (normalizedCounts.get(normalized) ?? 0) + 1);
      if (code) codes.add(code);

      const seen = new Set([user.id]);
      let parent = direct.get(user.id);
      while (parent) {
        if (seen.has(parent)) throw new Error("Legacy direct referrals contain a cycle. No import performed.");
        seen.add(parent);
        parent = direct.get(parent);
      }
    }

    if (process.argv.includes("--apply")) {
      await rehearsal.$transaction(async (tx) => {
        await tx.$executeRaw`LOCK TABLE "User" IN SHARE ROW EXCLUSIVE MODE`;
        if (await tx.user.count()) throw new Error("Account rehearsal requires an empty target user table.");
        const inserted = await tx.user.createMany({
          data: snapshot.users.map((user) => ({
            id: user.id,
            email: user.email,
            passwordHash: user.passwordHash,
            name: user.name,
            phone: user.phone,
            role: user.role === "ADMIN" ? "ADMIN" : "RESELLER",
            status: user.status === "ACTIVE" ? "ACTIVE" : user.status === "SUSPENDED" ? "FROZEN" : "DISABLED",
            affiliateCode: (user.referralCode?.trim() || user.slug?.trim() || "").toUpperCase() || null,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
          })),
        });
        for (const [id, referredById] of direct) {
          await tx.user.update({ where: { id }, data: { referredById } });
        }
        if (inserted.count !== snapshot.users.length) throw new Error("Imported account count did not match.");
      });
    }

    console.log(JSON.stringify({
      mode: process.argv.includes("--apply") ? "rehearsal" : "dry run",
      accounts: snapshot.users.length,
      directReferrals: direct.size,
      caseInsensitiveEmailConflicts: [...normalizedCounts.values()].filter((count) => count > 1).length,
    }));
  } finally {
    await Promise.all([legacy.$disconnect(), rehearsal.$disconnect()]);
  }
}

run().catch((error: unknown) => {
  // Do not log database errors containing row values or connection credentials.
  const safe = error instanceof Error && /^(Use a separate|Invalid or conflicting|An account|Legacy direct|Account rehearsal|Imported account)/.test(error.message)
    ? error.message : "Account rehearsal could not complete. Check the database configuration and schema.";
  console.error(safe);
  process.exitCode = 1;
});
