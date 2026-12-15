import db from '../config/db.js';

const VEHICLE_COLUMNS = Object.freeze({
  refNo: 'ref_no', vinChassis: 'vin_chassis', make: 'make', model: 'model', year: 'year',
  bodyType: 'body_type', steering: 'steering', stockCountry: 'stock_country', sellerType: 'seller_type',
  mileageKm: 'mileage_km', engineCc: 'engine_cc', transmission: 'transmission', fuelType: 'fuel_type', isFeatured: 'is_featured',
  priceUsd: 'price_usd', discountPct: 'discount_pct', pmPoints: 'pm_points', status: 'status', photoUrls: 'photo_urls',
});
const PROMOTION_COLUMNS = Object.freeze({
  title: 'title', promoType: 'promo_type', pointsOrPct: 'points_or_pct', startsAt: 'starts_at', endsAt: 'ends_at', isActive: 'is_active',
});
const VEHICLE_RETURNING = `id, ref_no AS "refNo", vin_chassis AS "vinChassis", make, model, year,
  body_type AS "bodyType", steering, stock_country AS "stockCountry", seller_type AS "sellerType",
  mileage_km AS "mileageKm", engine_cc AS "engineCc", transmission, fuel_type AS "fuelType", is_featured AS "isFeatured",
  price_usd AS "priceUsd", discount_pct AS "discountPct", pm_points AS "pmPoints", status, photo_urls AS "photoUrls", created_at AS "createdAt", updated_at AS "updatedAt"`;

function insertParts(data, columns) {
  const entries = Object.entries(data).filter(([key]) => columns[key]);
  const names = entries.map(([key]) => columns[key]);
  const values = entries.map(([, value]) => value);
  const placeholders = values.map((_, index) => `$${index + 1}`);
  return { names, values, placeholders };
}

function updateParts(data, columns, startAt = 1) {
  const entries = Object.entries(data).filter(([key]) => columns[key]);
  return {
    entries,
    values: entries.map(([, value]) => value),
    assignments: entries.map(([key], index) => `${columns[key]} = $${startAt + index}`),
  };
}

export async function listVehicles({ query = '', status = '', country = '' } = {}) {
  const result = await db.query(
    `SELECT ${VEHICLE_RETURNING} FROM public.vehicles
     WHERE ($1 = '' OR status = $1) AND ($2 = '' OR stock_country = $2)
       AND ($3 = '' OR ref_no ILIKE '%' || $3 || '%' OR vin_chassis ILIKE '%' || $3 || '%'
         OR make ILIKE '%' || $3 || '%' OR model ILIKE '%' || $3 || '%')
     ORDER BY created_at DESC, id DESC LIMIT 500`,
    [status, country, query],
  );
  return result.rows;
}

export async function getVehicle(id, database = db) {
  const result = await database.query(`SELECT ${VEHICLE_RETURNING} FROM public.vehicles WHERE id = $1`, [id]);
  return result.rows[0] ?? null;
}

export async function createVehicle(data) {
  const { names, values, placeholders } = insertParts(data, VEHICLE_COLUMNS);
  const result = await db.query(`INSERT INTO public.vehicles (${names.join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING ${VEHICLE_RETURNING}`, values);
  return result.rows[0];
}

export async function updateVehicle(id, data, database = db) {
  const { assignments, values } = updateParts(data, VEHICLE_COLUMNS, 2);
  const result = await database.query(
    `UPDATE public.vehicles SET ${assignments.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING ${VEHICLE_RETURNING}`,
    [id, ...values],
  );
  return result.rows[0] ?? null;
}

export async function deleteVehicle(id) {
  const result = await db.query('DELETE FROM public.vehicles WHERE id = $1 RETURNING id', [id]);
  return result.rowCount > 0;
}

const ORDER_SELECT = `SELECT q.id, q.vehicle_id AS "vehicleId", v.ref_no AS "refNo", v.make, v.model,
  q.buyer_name AS "buyerName", q.buyer_email AS "buyerEmail", q.destination_port AS "destinationPort",
  q.cif_usd AS "cifUsd", q.total_usd AS "totalUsd", q.status, q.created_at AS "createdAt"
  FROM public.quotes_orders q JOIN public.vehicles v ON v.id = q.vehicle_id`;

export async function listOrders() {
  const result = await db.query(`${ORDER_SELECT} ORDER BY q.created_at DESC, q.id DESC LIMIT 500`);
  return result.rows;
}

export async function createOrder(data) {
  return db.withTransaction(async (tx) => {
    const vehicle = await tx.query('SELECT status FROM public.vehicles WHERE id = $1 FOR UPDATE', [data.vehicleId]);
    if (!vehicle.rowCount) return null;
    if (!['Available', 'Clearance'].includes(vehicle.rows[0].status)) throw Object.assign(new Error('Vehicle is not available for a new order'), { code: 'VEHICLE_NOT_AVAILABLE' });
    const result = await tx.query(
      `INSERT INTO public.quotes_orders (vehicle_id, buyer_name, buyer_email, destination_port, cif_usd, total_usd, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, vehicle_id AS "vehicleId", buyer_name AS "buyerName", buyer_email AS "buyerEmail", destination_port AS "destinationPort", cif_usd AS "cifUsd", total_usd AS "totalUsd", status, created_at AS "createdAt"`,
      [data.vehicleId, data.buyerName, data.buyerEmail, data.destinationPort, data.cifUsd, data.totalUsd, data.status ?? 'Quote'],
    );
    if (data.status === 'Confirmed') {
      await tx.query("UPDATE public.vehicles SET status = 'Reserved', updated_at = CURRENT_TIMESTAMP WHERE id = $1", [data.vehicleId]);
      await tx.query("INSERT INTO public.cap_shipments (vehicle_id, quote_order_id, current_stage) VALUES ($1, $2, 'Order Confirmed') ON CONFLICT (quote_order_id) DO NOTHING", [data.vehicleId, result.rows[0].id]);
    }
    return result.rows[0];
  });
}

export async function updateOrderStatus(id, status) {
  return updateOrder(id, { status });
}

export async function updateOrder(id, data) {
  return db.withTransaction(async (tx) => {
    const existing = await tx.query('SELECT vehicle_id, status FROM public.quotes_orders WHERE id = $1 FOR UPDATE', [id]);
    if (!existing.rowCount) return null;
    const order = existing.rows[0];
    const vehicle = await tx.query('SELECT status FROM public.vehicles WHERE id = $1 FOR UPDATE', [order.vehicle_id]);
    if (data.status === 'Confirmed') {
      if (!['Available', 'Clearance', 'Reserved'].includes(vehicle.rows[0]?.status)) throw Object.assign(new Error('Vehicle is not available for confirmation'), { code: 'VEHICLE_NOT_AVAILABLE' });
      await tx.query("UPDATE public.vehicles SET status = 'Reserved', updated_at = CURRENT_TIMESTAMP WHERE id = $1", [order.vehicle_id]);
      await tx.query("INSERT INTO public.cap_shipments (vehicle_id, quote_order_id, current_stage) VALUES ($1, $2, 'Order Confirmed') ON CONFLICT (quote_order_id) DO NOTHING", [order.vehicle_id, id]);
    } else if (data.status === 'Cancelled' && order.status === 'Payment Verified') {
      throw Object.assign(new Error('A payment verified order cannot be cancelled'), { code: 'ORDER_PAYMENT_VERIFIED' });
    } else if (data.status === 'Cancelled' && vehicle.rows[0]?.status === 'Reserved') {
      await tx.query("UPDATE public.vehicles SET status = 'Available', updated_at = CURRENT_TIMESTAMP WHERE id = $1", [order.vehicle_id]);
    }
    const columns = { buyerName: 'buyer_name', buyerEmail: 'buyer_email', destinationPort: 'destination_port', cifUsd: 'cif_usd', totalUsd: 'total_usd', status: 'status' };
    const entries = Object.entries(data).filter(([key]) => columns[key]);
    if (entries.length) {
      const values = entries.map(([, value]) => value);
      const assignments = entries.map(([key], index) => `${columns[key]} = $${index + 2}`);
      await tx.query(`UPDATE public.quotes_orders SET ${assignments.join(', ')} WHERE id = $1`, [id, ...values]);
    }
    const result = await tx.query('SELECT id, vehicle_id AS "vehicleId", buyer_name AS "buyerName", buyer_email AS "buyerEmail", destination_port AS "destinationPort", cif_usd AS "cifUsd", total_usd AS "totalUsd", status FROM public.quotes_orders WHERE id = $1', [id]);
    return result.rows[0];
  });
}

export async function deleteOrder(id) {
  const result = await db.query('DELETE FROM public.quotes_orders WHERE id = $1 RETURNING id', [id]);
  return result.rowCount > 0;
}

export async function listPayments() {
  const result = await db.query(
    `SELECT p.id, p.quote_order_id AS "quoteOrderId", p.method, p.reference_code AS "referenceCode",
      p.amount_usd AS "amountUsd", p.status, p.verified_at AS "verifiedAt", p.created_at AS "createdAt",
      q.buyer_name AS "buyerName", q.total_usd AS "orderTotalUsd", v.ref_no AS "refNo"
     FROM public.payments p JOIN public.quotes_orders q ON q.id = p.quote_order_id
     JOIN public.vehicles v ON v.id = q.vehicle_id ORDER BY p.created_at DESC, p.id DESC LIMIT 500`,
  );
  return result.rows;
}

export async function createPayment(data) {
  const result = await db.query(
    `INSERT INTO public.payments (quote_order_id, method, reference_code, amount_usd)
     VALUES ($1, $2, $3, $4)
     RETURNING id, quote_order_id AS "quoteOrderId", method, reference_code AS "referenceCode", amount_usd AS "amountUsd", status, verified_at AS "verifiedAt", created_at AS "createdAt"`,
    [data.quoteOrderId, data.method, data.referenceCode, data.amountUsd],
  );
  return result.rows[0];
}

export async function updatePaymentStatus(id, status) {
  return updatePayment(id, { status });
}

export async function updatePayment(id, data) {
  return db.withTransaction(async (tx) => {
    const existing = await tx.query(
      `SELECT p.id, p.quote_order_id, p.amount_usd, p.status AS payment_status,
        q.vehicle_id, q.total_usd, q.status AS order_status
       FROM public.payments p JOIN public.quotes_orders q ON q.id = p.quote_order_id
       WHERE p.id = $1 FOR UPDATE OF p, q`, [id],
    );
    if (!existing.rowCount) return null;
    const payment = existing.rows[0];
    const nextStatus = data.status ?? payment.payment_status;
    const nextAmount = data.amountUsd ?? payment.amount_usd;
    if (nextStatus === 'Verified') {
      if (payment.order_status !== 'Confirmed' && payment.order_status !== 'Payment Verified') throw Object.assign(new Error('Confirm the order before verifying its payment'), { code: 'ORDER_NOT_CONFIRMED' });
      if (Number(nextAmount) < Number(payment.total_usd)) throw Object.assign(new Error('Payment amount does not cover the order total'), { code: 'PAYMENT_AMOUNT_INCOMPLETE' });
      await tx.query("UPDATE public.payments SET status = 'Verified', verified_at = CURRENT_TIMESTAMP, method = COALESCE($2, method), reference_code = COALESCE($3, reference_code), amount_usd = COALESCE($4, amount_usd) WHERE id = $1", [id, data.method ?? null, data.referenceCode ?? null, data.amountUsd ?? null]);
      await tx.query("UPDATE public.quotes_orders SET status = 'Payment Verified' WHERE id = $1", [payment.quote_order_id]);
      await tx.query("UPDATE public.vehicles SET status = 'Sold', updated_at = CURRENT_TIMESTAMP WHERE id = $1", [payment.vehicle_id]);
      await tx.query(
        `INSERT INTO public.cap_shipments (vehicle_id, quote_order_id, current_stage)
         VALUES ($1, $2, 'Payment Verified')
         ON CONFLICT (quote_order_id) DO UPDATE SET current_stage = 'Payment Verified', stage_updated_at = CURRENT_TIMESTAMP`,
        [payment.vehicle_id, payment.quote_order_id],
      );
    } else {
      await tx.query("UPDATE public.payments SET status = $2, verified_at = NULL, method = COALESCE($3, method), reference_code = COALESCE($4, reference_code), amount_usd = COALESCE($5, amount_usd) WHERE id = $1", [id, nextStatus, data.method ?? null, data.referenceCode ?? null, data.amountUsd ?? null]);
      if (payment.payment_status === 'Verified' && nextStatus !== 'Verified') {
        await tx.query("UPDATE public.quotes_orders SET status = 'Confirmed' WHERE id = $1", [payment.quote_order_id]);
        await tx.query("UPDATE public.vehicles SET status = 'Reserved', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND status = 'Sold'", [payment.vehicle_id]);
        await tx.query("UPDATE public.cap_shipments SET current_stage = 'Order Confirmed', stage_updated_at = CURRENT_TIMESTAMP WHERE quote_order_id = $1 AND current_stage = 'Payment Verified'", [payment.quote_order_id]);
      }
    }
    const result = await tx.query('SELECT id, quote_order_id AS "quoteOrderId", method, reference_code AS "referenceCode", amount_usd AS "amountUsd", status, verified_at AS "verifiedAt" FROM public.payments WHERE id = $1', [id]);
    return result.rows[0];
  });
}

export async function deletePayment(id) {
  return db.withTransaction(async (tx) => {
    const existing = await tx.query(
      `SELECT p.quote_order_id, p.status AS payment_status, q.vehicle_id
       FROM public.payments p JOIN public.quotes_orders q ON q.id = p.quote_order_id
       WHERE p.id = $1 FOR UPDATE OF p, q`, [id],
    );
    if (!existing.rowCount) return false;
    const payment = existing.rows[0];
    if (payment.payment_status === 'Verified') {
      await tx.query("UPDATE public.quotes_orders SET status = 'Confirmed' WHERE id = $1", [payment.quote_order_id]);
      await tx.query("UPDATE public.vehicles SET status = 'Reserved', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND status = 'Sold'", [payment.vehicle_id]);
      await tx.query("UPDATE public.cap_shipments SET current_stage = 'Order Confirmed', stage_updated_at = CURRENT_TIMESTAMP WHERE quote_order_id = $1 AND current_stage = 'Payment Verified'", [payment.quote_order_id]);
    }
    await tx.query('DELETE FROM public.payments WHERE id = $1', [id]);
    return true;
  });
}

export async function listShipments() {
  const result = await db.query(
    `SELECT s.id, s.vehicle_id AS "vehicleId", v.ref_no AS "refNo", v.make, v.model,
      s.quote_order_id AS "quoteOrderId", q.buyer_name AS "buyerName", q.destination_port AS "destinationPort",
      s.vessel_name AS "vesselName", s.bol_number AS "bolNumber", s.current_stage AS "currentStage",
      s.stage_updated_at AS "stageUpdatedAt", s.notes
     FROM public.cap_shipments s JOIN public.vehicles v ON v.id = s.vehicle_id
     JOIN public.quotes_orders q ON q.id = s.quote_order_id ORDER BY s.stage_updated_at DESC, s.id DESC LIMIT 500`,
  );
  return result.rows;
}

export async function createShipment(data) {
  return db.withTransaction(async (tx) => {
    const order = await tx.query('SELECT vehicle_id FROM public.quotes_orders WHERE id = $1', [data.quoteOrderId]);
    if (!order.rowCount) return null;
    if (String(order.rows[0].vehicle_id) !== String(data.vehicleId)) throw Object.assign(new Error('Shipment vehicle must match its order vehicle'), { code: 'SHIPMENT_VEHICLE_MISMATCH' });
    const result = await tx.query(
      `INSERT INTO public.cap_shipments (vehicle_id, quote_order_id, vessel_name, bol_number, current_stage, notes)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, vehicle_id AS "vehicleId", quote_order_id AS "quoteOrderId", vessel_name AS "vesselName", bol_number AS "bolNumber", current_stage AS "currentStage", stage_updated_at AS "stageUpdatedAt", notes`,
      [data.vehicleId, data.quoteOrderId, data.vesselName ?? null, data.bolNumber ?? null, data.currentStage ?? 'Order Confirmed', data.notes ?? null],
    );
    return result.rows[0];
  });
}

export async function updateShipment(id, data) {
  const result = await db.query(
    `UPDATE public.cap_shipments SET vessel_name = COALESCE($2, vessel_name), bol_number = COALESCE($3, bol_number),
      current_stage = COALESCE($4, current_stage), notes = COALESCE($5, notes),
      stage_updated_at = CASE WHEN $4::text IS NOT NULL THEN CURRENT_TIMESTAMP ELSE stage_updated_at END
     WHERE id = $1 RETURNING id, vehicle_id AS "vehicleId", quote_order_id AS "quoteOrderId", vessel_name AS "vesselName", bol_number AS "bolNumber", current_stage AS "currentStage", stage_updated_at AS "stageUpdatedAt", notes`,
    [id, data.vesselName ?? null, data.bolNumber ?? null, data.currentStage ?? null, data.notes ?? null],
  );
  return result.rows[0] ?? null;
}

export async function deleteShipment(id) {
  const result = await db.query('DELETE FROM public.cap_shipments WHERE id = $1 RETURNING id', [id]);
  return result.rowCount > 0;
}

export async function listPromotions() {
  const result = await db.query(
    `SELECT id, title, promo_type AS "promoType", points_or_pct AS "pointsOrPct", starts_at AS "startsAt", ends_at AS "endsAt", is_active AS "isActive", created_at AS "createdAt"
     FROM public.promotions ORDER BY starts_at DESC, id DESC LIMIT 500`,
  );
  return result.rows;
}

export async function createPromotion(data) {
  const { names, values, placeholders } = insertParts(data, PROMOTION_COLUMNS);
  const result = await db.query(
    `INSERT INTO public.promotions (${names.join(', ')}) VALUES (${placeholders.join(', ')})
     RETURNING id, title, promo_type AS "promoType", points_or_pct AS "pointsOrPct", starts_at AS "startsAt", ends_at AS "endsAt", is_active AS "isActive", created_at AS "createdAt"`, values,
  );
  return result.rows[0];
}

export async function updatePromotion(id, data) {
  const { assignments, values } = updateParts(data, PROMOTION_COLUMNS, 2);
  const result = await db.query(
    `UPDATE public.promotions SET ${assignments.join(', ')} WHERE id = $1
     RETURNING id, title, promo_type AS "promoType", points_or_pct AS "pointsOrPct", starts_at AS "startsAt", ends_at AS "endsAt", is_active AS "isActive", created_at AS "createdAt"`,
    [id, ...values],
  );
  return result.rows[0] ?? null;
}

export async function deletePromotion(id) {
  const result = await db.query('DELETE FROM public.promotions WHERE id = $1 RETURNING id', [id]);
  return result.rowCount > 0;
}

export async function getOverview() {
  const [vehicleCounts, orderCounts, paymentCounts, vesselCounts] = await Promise.all([
    db.query(`SELECT COUNT(*)::integer AS total, COUNT(*) FILTER (WHERE status IN ('Available','Clearance'))::integer AS active,
      COUNT(*) FILTER (WHERE created_at >= date_trunc('day', CURRENT_TIMESTAMP))::integer AS added_today FROM public.vehicles`),
    db.query(`SELECT COUNT(*)::integer AS pending FROM public.quotes_orders WHERE status = 'Quote'`),
    db.query(`SELECT COUNT(*)::integer AS awaiting FROM public.payments WHERE status = 'Pending'`),
    db.query(`SELECT COUNT(*)::integer AS in_transit FROM public.cap_shipments WHERE current_stage = 'Vessel Departed'`),
  ]);
  return { vehicles: vehicleCounts.rows[0], pendingQuotes: orderCounts.rows[0].pending, awaitingPayments: paymentCounts.rows[0].awaiting, vesselsInTransit: vesselCounts.rows[0].in_transit };
}
