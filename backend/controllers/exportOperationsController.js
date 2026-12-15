import * as model from '../models/exportOperationsModel.js';
import '../config/cloudinary.js';
import { createBulkImageStorage } from '../services/bulkImageStorage.js';

const exportImageStorage = createBulkImageStorage();

const VEHICLE_STATUSES = ['Available', 'Reserved', 'Sold', 'Inspection', 'Clearance'];
const SELLER_TYPES = ['PM Stock', '3rd Party Seller', 'Prime Seller'];
const ORDER_STATUSES = ['Quote', 'Confirmed', 'Cancelled'];
const PAYMENT_METHODS = ['Bank Transfer', 'Card', 'PayPal'];
const PAYMENT_STATUSES = ['Pending', 'Verified', 'Failed'];
const CAP_STAGES = ['Order Confirmed', 'Payment Verified', 'Export Inspection', 'Vessel Departed', 'Port Arrival', 'Local Delivery'];
const PROMO_TYPES = ['Discount', 'PM Points Campaign', 'Clearance'];

function invalid(message) { return Object.assign(new Error(message), { status: 400, code: 'VALIDATION_ERROR' }); }
function record(value, label = 'Request body') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid(`${label} must be an object.`);
  return value;
}
function requiredText(value, name, max = 160) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw invalid(`${name} is required and must be ${max} characters or fewer.`);
  return value.trim();
}
function optionalText(value, name, max = 160) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || value.trim().length > max) throw invalid(`${name} must be text of ${max} characters or fewer.`);
  return value.trim();
}
function numberValue(value, name, { min = 0, max = Number.MAX_SAFE_INTEGER, integer = false } = {}) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max || (integer && !Number.isInteger(number))) throw invalid(`${name} must be a valid ${integer ? 'whole number' : 'number'} between ${min} and ${max}.`);
  return number;
}
function oneOf(value, name, values) {
  if (!values.includes(value)) throw invalid(`${name} must be one of: ${values.join(', ')}.`);
  return value;
}
function dateValue(value, name, { nullable = false } = {}) {
  if (value === null && nullable) return null;
  if (typeof value !== 'string' || !value.trim() || !Number.isFinite(Date.parse(value))) throw invalid(`${name} must be a valid date and time.`);
  return new Date(value).toISOString();
}
function parseId(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{0,17}$/.test(value)) throw invalid('Resource id must be a positive integer.');
  return value;
}
function payloadFields(source, schema, { partial = false } = {}) {
  const body = record(source);
  const output = {};
  for (const [key, validate] of Object.entries(schema)) {
    if (Object.hasOwn(body, key)) output[key] = validate(body[key]);
    else if (!partial) output[key] = validate(undefined);
  }
  const unsupported = Object.keys(body).find((key) => !Object.hasOwn(schema, key));
  if (unsupported) throw invalid(`Unsupported field: ${unsupported}.`);
  if (!Object.keys(output).length) throw invalid('Provide at least one field to update.');
  if (output.promoType === 'Discount' && output.pointsOrPct > 100) throw invalid('Discount promotions cannot exceed 100 percent.');
  return output;
}

const vehicleSchema = {
  refNo: (value) => requiredText(value, 'refNo', 32).toUpperCase(),
  vinChassis: (value) => optionalText(value, 'vinChassis', 80),
  make: (value) => requiredText(value, 'make', 100),
  model: (value) => requiredText(value, 'model', 140),
  year: (value) => numberValue(value, 'year', { min: 1886, max: new Date().getUTCFullYear() + 1, integer: true }),
  bodyType: (value) => optionalText(value, 'bodyType', 80),
  steering: (value) => optionalText(value, 'steering', 24),
  stockCountry: (value) => requiredText(value, 'stockCountry', 80),
  sellerType: (value) => oneOf(value, 'sellerType', SELLER_TYPES),
  mileageKm: (value) => value === undefined ? 0 : numberValue(value, 'mileageKm', { max: 2147483647, integer: true }),
  engineCc: (value) => value === undefined || value === null || value === '' ? null : numberValue(value, 'engineCc', { min: 1, max: 20000, integer: true }),
  transmission: (value) => optionalText(value, 'transmission', 32),
  fuelType: (value) => optionalText(value, 'fuelType', 32),
  isFeatured: (value) => { if (value === undefined) return false; if (typeof value !== 'boolean') throw invalid('isFeatured must be true or false.'); return value; },
  priceUsd: (value) => numberValue(value, 'priceUsd', { max: 999999999999.99 }),
  discountPct: (value) => value === undefined ? 0 : numberValue(value, 'discountPct', { max: 100 }),
  pmPoints: (value) => value === undefined ? 0 : numberValue(value, 'pmPoints', { max: 2147483647, integer: true }),
  status: (value) => value === undefined ? 'Available' : oneOf(value, 'status', VEHICLE_STATUSES),
  photoUrls: (value) => {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.length > 20 || value.some((url) => typeof url !== 'string' || url.length > 2048 || !/^https?:\/\//i.test(url))) throw invalid('photoUrls must contain up to 20 valid http(s) URLs.');
    return value.map((url) => url.trim());
  },
};

const orderSchema = {
  vehicleId: (value) => parseId(String(value)),
  buyerName: (value) => requiredText(value, 'buyerName', 180),
  buyerEmail: (value) => { const email = requiredText(value, 'buyerEmail', 254).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalid('buyerEmail must be valid.'); return email; },
  destinationPort: (value) => requiredText(value, 'destinationPort', 160),
  cifUsd: (value) => numberValue(value, 'cifUsd', { max: 999999999999.99 }),
  totalUsd: (value) => numberValue(value, 'totalUsd', { max: 999999999999.99 }),
  status: (value) => value === undefined ? 'Quote' : oneOf(value, 'status', ORDER_STATUSES),
};

const paymentSchema = {
  quoteOrderId: (value) => parseId(String(value)),
  method: (value) => oneOf(value, 'method', PAYMENT_METHODS),
  referenceCode: (value) => requiredText(value, 'referenceCode', 100),
  amountUsd: (value) => numberValue(value, 'amountUsd', { max: 999999999999.99 }),
};

const shipmentSchema = {
  vehicleId: (value) => parseId(String(value)),
  quoteOrderId: (value) => parseId(String(value)),
  vesselName: (value) => optionalText(value, 'vesselName', 160),
  bolNumber: (value) => optionalText(value, 'bolNumber', 100),
  currentStage: (value) => value === undefined ? 'Order Confirmed' : oneOf(value, 'currentStage', CAP_STAGES),
  notes: (value) => optionalText(value, 'notes', 4000),
};

const promotionSchema = {
  title: (value) => requiredText(value, 'title', 180),
  promoType: (value) => oneOf(value, 'promoType', PROMO_TYPES),
  pointsOrPct: (value) => numberValue(value, 'pointsOrPct', { max: 999999.99 }),
  startsAt: (value) => dateValue(value, 'startsAt'),
  endsAt: (value) => value === null ? null : dateValue(value, 'endsAt'),
  isActive: (value) => { if (typeof value !== 'boolean') throw invalid('isActive must be true or false.'); return value; },
};

function handleError(res, error) {
  if (error.status)
    return res.status(error.status).json({
      success: false,
      error: { code: error.code, message: error.message }
    });
  if (error.code === '23505')
    return res.status(409).json({
      success: false,
      error: { code: 'DUPLICATE_VALUE', message: 'A record with that unique value already exists.' }
    });
  if (error.code === '23503')
    return res.status(409).json({
      success: false,
      error: { code: 'RELATED_RECORD_EXISTS', message: 'This record is linked to another record and cannot be changed or deleted.' }
    });
  if (error.code === '23514' || error.code === '22P02')
    return res.status(400).json({
      success: false,
      error: { code: 'DATABASE_CONSTRAINT', message: 'One or more values do not meet the database constraints.' }
    });
  if (error.code === 'VEHICLE_NOT_AVAILABLE' || error.code === 'PAYMENT_AMOUNT_INCOMPLETE' || error.code === 'ORDER_NOT_CONFIRMED' || error.code === 'SHIPMENT_VEHICLE_MISMATCH' || error.code === 'ORDER_PAYMENT_VERIFIED')
    return res.status(409).json({
      success: false,
      error: { code: error.code, message: error.message }
    });
  if (error.code === '42P01' || error.code === '42703')
    return res.status(503).json({
      success: false,
      error: { code: 'EXPORT_SCHEMA_NOT_READY', message: 'Export operations database migration is required before this workspace can be used.' }
  });
  if (error.code === 'EXPORT_IMAGE_UPLOAD_FAILED')
    return res.status(502).json({
      success: false,
      error: { code: error.code, message: error.message }
    });
  console.error('export operations database request failed', { code: typeof error.code === 'string' ? error.code : 'DATABASE_ERROR' });
  return res.status(500).json({
    success: false,
    error: { code: 'DATABASE_ERROR', message: 'Could not complete the database request. Please try again.' }
  });
}

function endpoint(work) {
  return async (req, res) => {
    try { await work(req, res); } catch (error) { handleError(res, error); }
  };
}
function resourceController({ list, create, update, remove, schema, updateSchema = schema, idParam = 'id' }) {
  return {
    list: endpoint(async (req, res) => res.json({ success: true, records: await list(req) })),
    create: endpoint(async (req, res) => {
      const record = await create(payloadFields(req.body, schema));
      if (!record) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Related record not found.' } });
      return res.status(201).json({ success: true, record });
    }),
    update: endpoint(async (req, res) => {
      const record = await update(parseId(req.params[idParam]), payloadFields(req.body, updateSchema, { partial: true }));
      if (!record) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Record not found.' } });
      return res.json({ success: true, record });
    }),
    remove: endpoint(async (req, res) => {
      if (!await remove(parseId(req.params[idParam]))) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Record not found.' } });
      return res.status(204).end();
    }),
  };
}

const vehicleResources = resourceController({ list: (req) => model.listVehicles({ query: String(req.query.q ?? '').slice(0, 120), status: String(req.query.status ?? ''), country: String(req.query.country ?? '') }), create: model.createVehicle, update: model.updateVehicle, remove: model.deleteVehicle, schema: vehicleSchema });

export const vehicleController = {
  ...vehicleResources,
  uploadPhotos: endpoint(async (req, res) => {
    const id = parseId(req.params.id);
    const vehicle = await model.getVehicle(id);
    if (!vehicle)
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Vehicle record not found.'
        }
      });
    const files = req.files ?? [];
    if (!files.length)
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_REQUEST', message: 'Choose at least one image to upload.' }
      });
    if (vehicle.photoUrls.length + files.length > 20) throw invalid('A vehicle can have no more than 20 photos.');

    const uploaded = [];
    try {
      for (const file of files) {
        uploaded.push(await exportImageStorage.upload({ carId: `export-${id}`, file }));
      }
      const updated = await model.updateVehicle(id, {
        photoUrls: [...vehicle.photoUrls, ...uploaded.map((image) => image.url)],
      });
      if (!updated) throw Object.assign(new Error('Vehicle record not found.'), { status: 404, code: 'NOT_FOUND' });
      return res.status(201).json({ success: true, record: updated });
    } catch (error) {
      await Promise.allSettled(uploaded.map((image) => exportImageStorage.remove(image.publicId)));
      if (error.status) throw error;
      throw Object.assign(new Error('The vehicle photos could not be uploaded. Please try again.'), { code: 'EXPORT_IMAGE_UPLOAD_FAILED' });
    }
  }),
};
const orderPatchSchema = {
  buyerName: (value) => requiredText(value, 'buyerName', 180),
  buyerEmail: (value) => { const email = requiredText(value, 'buyerEmail', 254).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalid('buyerEmail must be valid.'); return email; },
  destinationPort: (value) => requiredText(value, 'destinationPort', 160),
  cifUsd: (value) => numberValue(value, 'cifUsd', { max: 999999999999.99 }), totalUsd: (value) => numberValue(value, 'totalUsd', { max: 999999999999.99 }),
  status: (value) => oneOf(value, 'status', ORDER_STATUSES),
};
const paymentPatchSchema = {
  method: (value) => oneOf(value, 'method', PAYMENT_METHODS), referenceCode: (value) => requiredText(value, 'referenceCode', 100),
  amountUsd: (value) => numberValue(value, 'amountUsd', { max: 999999999999.99 }), status: (value) => oneOf(value, 'status', PAYMENT_STATUSES),
};

export const orderController = resourceController({ list: model.listOrders, create: model.createOrder, update: model.updateOrder, remove: model.deleteOrder, updateSchema: orderPatchSchema, schema: {
  vehicleId: (value) => parseId(String(value)), buyerName: (value) => requiredText(value, 'buyerName', 180),
  buyerEmail: (value) => { const email = requiredText(value, 'buyerEmail', 254).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalid('buyerEmail must be valid.'); return email; },
  destinationPort: (value) => requiredText(value, 'destinationPort', 160),
  cifUsd: (value) => numberValue(value, 'cifUsd', { max: 999999999999.99 }),
  totalUsd: (value) => numberValue(value, 'totalUsd', { max: 999999999999.99 }),
  status: (value) => oneOf(value, 'status', ORDER_STATUSES),
} });
export const paymentController = resourceController({ list: model.listPayments, create: model.createPayment, update: model.updatePayment, remove: model.deletePayment, updateSchema: paymentPatchSchema, schema: {
  method: (value) => oneOf(value, 'method', PAYMENT_METHODS), referenceCode: (value) => requiredText(value, 'referenceCode', 100),
  amountUsd: (value) => numberValue(value, 'amountUsd', { max: 999999999999.99 }), status: (value) => oneOf(value, 'status', PAYMENT_STATUSES),
} });
export const shipmentController = resourceController({ list: model.listShipments, create: model.createShipment, update: model.updateShipment, remove: model.deleteShipment, schema: shipmentSchema });
export const promotionController = resourceController({ list: model.listPromotions, create: model.createPromotion, update: model.updatePromotion, remove: model.deletePromotion, schema: promotionSchema });

export const overview = endpoint(async (req, res) => res.json({ success: true, overview: await model.getOverview() }));
