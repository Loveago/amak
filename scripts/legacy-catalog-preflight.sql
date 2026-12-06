WITH RECURSIVE ancestry AS (
  SELECT "childId" AS agent, "parentId" AS ancestor,
         ARRAY["childId", "parentId"] AS visited
  FROM "Referral" WHERE level = 1 AND "childId" <> "parentId"
  UNION ALL
  SELECT a.agent, r."parentId", a.visited || r."parentId"
  FROM ancestry a JOIN "Referral" r ON r."childId" = a.ancestor AND r.level = 1
  WHERE NOT r."parentId" = ANY(a.visited)
), catalog AS (
  SELECT p.id, p."basePriceGhs"::numeric AS base, p.status AS product_status,
         c.status AS category_status, c.slug,
         CASE lower(c.slug)
           WHEN 'mtn' THEN 'MTN' WHEN 'telecel' THEN 'TELECEL'
           WHEN 'at-ishare' THEN 'AIRTELTIGO_ISHARE' WHEN 'at-bigtime' THEN 'AIRTELTIGO_BIGTIME'
           WHEN 'mtn-express' THEN 'MTN_XPRESS' END AS network,
         CASE WHEN lower(trim(p.size)) ~ '^[0-9]+([.][0-9]+)?[[:space:]]*(gb|mb)?$' THEN
           substring(trim(p.size) FROM '^[0-9]+[.]?[0-9]*')::numeric /
           CASE WHEN lower(trim(p.size)) LIKE '%mb' THEN 1000 ELSE 1 END
         END AS capacity_gb
  FROM "Product" p JOIN "Category" c ON c.id = p."categoryId"
), enabled AS (
  SELECT ap."agentId" AS agent, c.id AS product, c.network, c.capacity_gb, c.slug,
         c.base + coalesce((
           SELECT sum(p."affiliateMarkupGhs"::numeric)
           FROM ancestry a JOIN "AgentProduct" p ON p."agentId" = a.ancestor AND p."productId" = c.id
           WHERE a.agent = ap."agentId"
         ), 0) AS wholesale,
         ap."markupGhs"::numeric AS markup
  FROM "AgentProduct" ap JOIN catalog c ON c.id = ap."productId"
  JOIN "User" u ON u.id = ap."agentId"
  WHERE ap."isActive" AND c.product_status = 'ACTIVE' AND c.category_status = 'ACTIVE'
    AND u.role = 'AGENT' AND u.status = 'ACTIVE' AND u.slug IS NOT NULL
), duplicate_offers AS (
  SELECT agent, network, capacity_gb, count(*) AS offers
  FROM enabled WHERE network IS NOT NULL AND capacity_gb > 0
  GROUP BY agent, network, capacity_gb HAVING count(*) > 1
), duplicate_packages AS (
  SELECT network, capacity_gb, count(DISTINCT product) AS products
  FROM enabled WHERE network IS NOT NULL AND capacity_gb > 0
  GROUP BY network, capacity_gb HAVING count(DISTINCT product) > 1
)
SELECT json_build_object(
  'offers', (SELECT count(*) FROM enabled),
  'mapped_offers', (SELECT count(*) FROM enabled WHERE network IS NOT NULL AND capacity_gb > 0),
  'unmapped_categories', (SELECT coalesce(jsonb_object_agg(slug, total), '{}'::jsonb)
     FROM (SELECT slug, count(*) AS total FROM enabled WHERE network IS NULL OR capacity_gb IS NULL OR capacity_gb <= 0 GROUP BY slug) x),
  'duplicate_storefront_offer_groups', (SELECT count(*) FROM duplicate_offers),
  'duplicate_catalog_package_groups', (SELECT count(*) FROM duplicate_packages),
  'nonpositive_wholesale_offers', (SELECT count(*) FROM enabled WHERE wholesale IS NULL OR wholesale <= 0),
  'sub_pesewa_storefront_prices', (SELECT count(*) FROM enabled WHERE abs((wholesale + markup)*100 - round((wholesale + markup)*100)) > 0.00001),
  'withdrawal_review', (SELECT coalesce(jsonb_object_agg(state, data), '{}'::jsonb) FROM (
    SELECT status::text AS state, json_build_object('count', count(*), 'gross_ghs', round(sum("amountGhs"::numeric), 2)) AS data
    FROM "Withdrawal" WHERE status IN ('PENDING', 'APPROVED') GROUP BY 1
  ) x),
  'order_items', (SELECT count(*) FROM "OrderItem"),
  'multi_item_orders', (SELECT count(*) FROM (SELECT "orderId" FROM "OrderItem" GROUP BY 1 HAVING count(*) > 1) x)
) AS preflight;
