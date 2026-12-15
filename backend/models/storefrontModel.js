import db from '../config/db.js';

const PUBLIC_VEHICLE_FIELDS = `id, ref_no AS "refNo", make, model, year, body_type AS "bodyType",
  stock_country AS "stockCountry", seller_type AS "sellerType", mileage_km AS "mileageKm",
  engine_cc AS "engineCc", transmission, fuel_type AS "fuelType", price_usd AS "priceUsd",
  discount_pct AS "discountPct", pm_points AS "pmPoints", photo_urls AS "photoUrls", is_featured AS "isFeatured"`;

export async function getStorefrontOverview() {
  const [metrics, facets, makeCounts, typeCounts, countryCounts, featured, promotions, announcement, testimonials, faqs, editorial] = await Promise.all([
    db.query(`SELECT COUNT(*) FILTER (WHERE status = 'Available')::integer AS "activeVehicles",
      COUNT(*) FILTER (WHERE status = 'Available' AND created_at >= date_trunc('day', CURRENT_TIMESTAMP))::integer AS "addedToday"
      FROM public.vehicles`),
    db.query(`SELECT COALESCE(json_agg(DISTINCT make ORDER BY make) FILTER (WHERE make IS NOT NULL), '[]'::json) AS makes,
      COALESCE(json_agg(DISTINCT body_type ORDER BY body_type) FILTER (WHERE body_type IS NOT NULL), '[]'::json) AS "bodyTypes",
      COALESCE(json_agg(DISTINCT stock_country ORDER BY stock_country) FILTER (WHERE stock_country IS NOT NULL), '[]'::json) AS "stockCountries",
      MIN(year)::integer AS "minYear", MAX(year)::integer AS "maxYear"
      FROM public.vehicles WHERE status = 'Available'`),
    db.query(`SELECT make AS label, COUNT(*)::integer AS count FROM public.vehicles WHERE status = 'Available' AND make IS NOT NULL GROUP BY make ORDER BY count DESC, make LIMIT 40`),
    db.query(`SELECT body_type AS label, COUNT(*)::integer AS count FROM public.vehicles WHERE status = 'Available' AND body_type IS NOT NULL GROUP BY body_type ORDER BY count DESC, body_type LIMIT 40`),
    db.query(`SELECT stock_country AS label, COUNT(*)::integer AS count FROM public.vehicles WHERE status = 'Available' AND stock_country IS NOT NULL GROUP BY stock_country ORDER BY count DESC, stock_country LIMIT 40`),
    db.query(`SELECT ${PUBLIC_VEHICLE_FIELDS} FROM public.vehicles WHERE status = 'Available'
      ORDER BY is_featured DESC, pm_points DESC, created_at DESC, id DESC LIMIT 8`),
    db.query(`SELECT id, title, promo_type AS "promoType", points_or_pct AS "pointsOrPct", starts_at AS "startsAt", ends_at AS "endsAt"
      FROM public.promotions WHERE is_active = TRUE AND starts_at <= CURRENT_TIMESTAMP
        AND (ends_at IS NULL OR ends_at >= CURRENT_TIMESTAMP)
      ORDER BY starts_at DESC, id DESC LIMIT 6`),
    db.query(`SELECT id, title, message FROM public.storefront_announcements
      WHERE is_active = TRUE AND starts_at <= CURRENT_TIMESTAMP
        AND (ends_at IS NULL OR ends_at >= CURRENT_TIMESTAMP)
      ORDER BY priority DESC, starts_at DESC, id DESC LIMIT 1`),
    db.query(`SELECT id, buyer_name AS "buyerName", buyer_country AS "buyerCountry", quote, rating
      , helpful_count AS "helpfulCount" FROM public.buyer_testimonials WHERE is_published = TRUE ORDER BY created_at DESC, id DESC LIMIT 6`),
    db.query(`SELECT id, question, answer FROM public.storefront_faqs WHERE is_published = TRUE ORDER BY sort_order, id LIMIT 12`),
    db.query(`SELECT id, category, title, summary, href, published_at AS "publishedAt" FROM public.storefront_editorial WHERE is_published = TRUE ORDER BY published_at DESC, id DESC LIMIT 12`),
  ]);
  return {
    metrics: metrics.rows[0], facets: { ...facets.rows[0], makeCounts: makeCounts.rows, typeCounts: typeCounts.rows, countryCounts: countryCounts.rows }, featured: featured.rows,
    promotions: promotions.rows, announcement: announcement.rows[0] ?? null, testimonials: testimonials.rows,
    faqs: faqs.rows, editorial: editorial.rows,
  };
}

export async function searchAvailableVehicles({ query, make, model, bodyType, steering, yearFrom, yearTo, priceFrom, priceTo, discountMin, stockCountry, deal, sellerType, tab }) {
  return db.withTransaction(async (tx) => {
    const result = await tx.query(`SELECT ${PUBLIC_VEHICLE_FIELDS}, COUNT(*) OVER()::integer AS "matchedCount" FROM public.vehicles
      WHERE status = 'Available'
        AND ($1 = '' OR ref_no ILIKE '%' || $1 || '%' OR make ILIKE '%' || $1 || '%' OR model ILIKE '%' || $1 || '%')
        AND ($2 = '' OR make = $2) AND ($3 = '' OR model ILIKE '%' || $3 || '%') AND ($4 = '' OR body_type = $4)
        AND ($5 = '' OR steering = $5)
        AND ($6::integer IS NULL OR year >= $6) AND ($7::integer IS NULL OR year <= $7)
        AND ($8::numeric IS NULL OR price_usd >= $8) AND ($9::numeric IS NULL OR price_usd <= $9)
        AND ($10 = '' OR stock_country = $10)
        AND ($11::numeric IS NULL OR discount_pct >= $11)
        AND ($12 = '' OR ($12 = 'Special Offer' AND discount_pct > 0 AND created_at >= CURRENT_DATE)
          OR ($12 = 'Clearance' AND (status = 'Clearance' OR discount_pct > 0)) OR ($12 = 'Prime Seller' AND seller_type = 'Prime Seller'))
        AND ($13 = '' OR seller_type = $13)
        AND ($14 = '' OR ($14 = 'New Arrivals' AND created_at >= CURRENT_TIMESTAMP - INTERVAL '30 days')
          OR ($14 = 'Clearance' AND (status = 'Clearance' OR discount_pct > 0)) OR ($14 = 'Premium Class' AND price_usd >= 25000)
          OR ($14 = '3rd Party Seller' AND seller_type = '3rd Party Seller'))
      ORDER BY is_featured DESC, created_at DESC, id DESC LIMIT 36`,
    [query, make, model, bodyType, steering, yearFrom, yearTo, priceFrom, priceTo, stockCountry, discountMin, deal, sellerType, tab]);
    await tx.query(`INSERT INTO public.storefront_searches(query_text, filters, result_count)
    VALUES ($1, $2::jsonb, $3)`, [query || null, JSON.stringify({ make, model, bodyType, steering, yearFrom, yearTo, priceFrom, priceTo, discountMin, stockCountry, deal, sellerType, tab }), result.rowCount]);
    return { records: result.rows.map(({ matchedCount, ...record }) => record), resultCount: result.rows[0]?.matchedCount ?? 0 };
  });
}

export async function getAvailableVehicle(id) {
  const result = await db.query(`SELECT ${PUBLIC_VEHICLE_FIELDS} FROM public.vehicles WHERE id = $1 AND status = 'Available'`, [id]);
  return result.rows[0] ?? null;
}

export async function createInquiry({ vehicleId, requestType, buyerName, buyerEmail, buyerPhone, destinationCountry, destinationPort, shippingMethod }) {
  const result = await db.query(`INSERT INTO public.storefront_inquiries(
      vehicle_id, request_type, buyer_name, buyer_email, buyer_phone, destination_country,
      destination_port, shipping_method, vehicle_price_usd)
    SELECT id, $2, $3, $4, $5, $6, $7, $8, price_usd FROM public.vehicles
    WHERE id = $1 AND status = 'Available'
    RETURNING id, created_at AS "createdAt"`,
  [vehicleId, requestType, buyerName, buyerEmail, buyerPhone, destinationCountry, destinationPort, shippingMethod]);
  return result.rows[0] ?? null;
}

export async function subscribeNewsletter(email) {
  const result = await db.query(`INSERT INTO public.storefront_newsletters(email, is_active, subscribed_at, unsubscribed_at)
    VALUES ($1, TRUE, CURRENT_TIMESTAMP, NULL)
    ON CONFLICT (LOWER(email)) DO UPDATE SET is_active = TRUE, subscribed_at = CURRENT_TIMESTAMP, unsubscribed_at = NULL
    RETURNING id`, [email]);
  return Boolean(result.rowCount);
}

export async function getFavorites(clientKey) {
  const result = await db.query(`SELECT v.id::text AS id FROM public.storefront_favorites f
    JOIN public.vehicles v ON v.id = f.vehicle_id AND v.status = 'Available'
    WHERE f.client_key = $1 ORDER BY f.created_at DESC`, [clientKey]);
  return result.rows.map((row) => row.id);
}

export async function setFavorite({ clientKey, vehicleId, favorite }) {
  if (!favorite) {
    await db.query('DELETE FROM public.storefront_favorites WHERE client_key = $1 AND vehicle_id = $2', [clientKey, vehicleId]);
    return true;
  }
  const result = await db.query(`INSERT INTO public.storefront_favorites(client_key, vehicle_id)
    SELECT $1, id FROM public.vehicles WHERE id = $2 AND status = 'Available'
    ON CONFLICT (client_key, vehicle_id) DO NOTHING RETURNING vehicle_id`, [clientKey, vehicleId]);
  if (result.rowCount) return true;
  const existing = await db.query(`SELECT 1 FROM public.storefront_favorites f JOIN public.vehicles v ON v.id = f.vehicle_id
    WHERE f.client_key = $1 AND f.vehicle_id = $2 AND v.status = 'Available'`, [clientKey, vehicleId]);
  return Boolean(existing.rowCount);
}

export async function voteHelpful(id, clientKey) {
  const result = await db.query(`WITH inserted AS (
      INSERT INTO public.storefront_testimonial_votes(testimonial_id, client_key)
      SELECT id, $2 FROM public.buyer_testimonials WHERE id = $1 AND is_published = TRUE
      ON CONFLICT DO NOTHING RETURNING testimonial_id
    ), updated AS (
      UPDATE public.buyer_testimonials SET helpful_count = helpful_count + 1
      WHERE id IN (SELECT testimonial_id FROM inserted) RETURNING helpful_count
    )
    SELECT helpful_count AS "helpfulCount" FROM updated
    UNION ALL SELECT helpful_count AS "helpfulCount" FROM public.buyer_testimonials WHERE id = $1 AND is_published = TRUE AND NOT EXISTS (SELECT 1 FROM inserted)
    LIMIT 1`, [id, clientKey]);
  return result.rows[0] ?? null;
}

export async function getRecentlyViewed(clientKey) {
  const result = await db.query(`SELECT ${PUBLIC_VEHICLE_FIELDS} FROM public.storefront_recently_viewed r
    JOIN public.vehicles v ON v.id = r.vehicle_id AND v.status = 'Available'
    WHERE r.client_key = $1 ORDER BY r.viewed_at DESC LIMIT 8`, [clientKey]);
  return result.rows;
}

export async function recordRecentlyViewed(clientKey, vehicleId) {
  await db.query(`INSERT INTO public.storefront_recently_viewed(client_key, vehicle_id)
    SELECT $1, id FROM public.vehicles WHERE id = $2 AND status = 'Available'
    ON CONFLICT (client_key, vehicle_id) DO UPDATE SET viewed_at = CURRENT_TIMESTAMP`, [clientKey, vehicleId]);
}
