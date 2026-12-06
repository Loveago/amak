import { prisma } from "./prisma";

export async function findLoginAccount(email: string) {
  const matches = await prisma.user.findMany({
    where: { email: { equals: email, mode: "insensitive" } },
    take: 2,
  });
  if (matches.length === 1) return matches[0];

  // A migration may preserve multiple legacy accounts with different email casing.
  // An ambiguous login needs the exact address from the original account.
  if (matches.length > 1) return prisma.user.findUnique({ where: { email } });
  return null;
}
