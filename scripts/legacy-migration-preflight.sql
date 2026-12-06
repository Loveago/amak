WITH agent_counts AS (
  SELECT count(*) FILTER (WHERE "role" = 'AGENT') AS agents,
         count(*) FILTER (WHERE "role" = 'ADMIN') AS admins,
         count(*) FILTER (WHERE "role" = 'AGENT' AND "status" = 'ACTIVE' AND "slug" IS NOT NULL) AS active_storefronts,
         count(*) FILTER (WHERE "role" = 'AGENT' AND "slug" IS NULL) AS agents_without_slug,
         count(*) FILTER (WHERE "passwordHash" !~ '^[$]2[aby][$][0-9]{2}[$]') AS unsupported_password_hashes
  FROM "User"
), duplicate_emails AS (
  SELECT count(*) AS groups FROM (SELECT lower(trim(email)) FROM "User" GROUP BY 1 HAVING count(*) > 1) AS duplicates
), duplicate_codes AS (
  SELECT count(*) AS groups FROM (
    SELECT upper(trim("referralCode")) FROM "User" WHERE nullif(trim("referralCode"), '') IS NOT NULL
    GROUP BY 1 HAVING count(*) > 1
  ) AS duplicates
), referral_conflicts AS (
  SELECT count(*) AS children FROM (
    SELECT "childId" FROM "Referral" WHERE level = 1 GROUP BY "childId" HAVING count(*) > 1
  ) AS conflicts
), prices AS (
  SELECT count(*) AS agent_products, count(*) FILTER (WHERE ap."isActive") AS active_agent_products,
         count(*) FILTER (WHERE ap."isActive" AND (p."basePriceGhs" IS NULL OR p."basePriceGhs" <= 0)) AS active_products_without_positive_base,
         count(*) FILTER (WHERE ap."markupGhs" < 0 OR ap."affiliateMarkupGhs" < 0) AS negative_markup_rows
  FROM "AgentProduct" ap JOIN "Product" p ON p.id = ap."productId"
), wallets AS (
  SELECT count(*) AS wallets, count(*) FILTER (WHERE "balanceGhs" < 0) AS negative_balances,
         coalesce(sum(round("balanceGhs"::numeric * 100)), 0)::text AS balance_pesewas,
         count(*) FILTER (WHERE abs("balanceGhs"::numeric * 100 - round("balanceGhs"::numeric * 100)) > 0.00001) AS fractional_pesewa_balances
  FROM "Wallet"
)
SELECT json_build_object(
  'accounts', (SELECT row_to_json(a) FROM agent_counts a),
  'normalized_email_conflict_groups', (SELECT groups FROM duplicate_emails),
  'normalized_referral_code_conflict_groups', (SELECT groups FROM duplicate_codes),
  'children_with_multiple_direct_sponsors', (SELECT children FROM referral_conflicts),
  'prices', (SELECT row_to_json(p) FROM prices p),
  'wallets', (SELECT row_to_json(w) FROM wallets w),
  'withdrawals', (SELECT coalesce(jsonb_object_agg(state, total), '{}'::jsonb) FROM (SELECT status::text AS state, count(*) AS total FROM "Withdrawal" GROUP BY 1) x),
  'orders', (SELECT coalesce(jsonb_agg(row_to_json(x)), '[]'::jsonb) FROM (
    SELECT status::text AS state, "providerStatus" AS provider_state, ("providerReference" IS NOT NULL) AS has_provider_reference, count(*) AS total
    FROM "Order" GROUP BY 1, 2, 3 ORDER BY 1, 2, 3
  ) x)
) AS preflight;
