import * as model from '../models/storefrontModel.js';

const fail = (res, status, code, message) => res.status(status).json({ success: false, error: { code, message } });
const badRequest = (message) => Object.assign(new Error(message), { status: 400, code: 'VALIDATION_ERROR' });
const cleanText = (value, label, max, { required = false } = {}) => {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw badRequest(`${label} is required and must be ${max} characters or fewer.`);
  return value.trim();
};
const numericFilter = (value, label, { integer = false } = {}) => {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || (integer && !Number.isInteger(number)) || number > (integer ? 2200 : 999999999999.99)) throw badRequest(`${label} is invalid.`);
  return number;
};
const validId = (value) => {
  const id = String(value ?? '');
  if (!/^[1-9]\d{0,17}$/.test(id)) throw badRequest('A valid vehicle is required.');
  return id;
};
const validClientKey = (value) => {
  const key = String(value ?? '');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key)) throw badRequest('A valid browser key is required.');
  return key;
};

function handleFailure(res, error) {
  if (error.status) return fail(res, error.status, error.code, error.message);
  if (error.code === '42P01' || error.code === '42703') return fail(res, 503, 'STOREFRONT_SCHEMA_NOT_READY', 'The storefront database migration is required before this page can load.');
  console.error('storefront request failed', { code: typeof error.code === 'string' ? error.code : 'DATABASE_ERROR' });
  return fail(res, 500, 'STOREFRONT_REQUEST_FAILED', 'This request could not be completed. Please try again.');
}

export const getOverview = async (_req, res) => {
  try { return res.json({ success: true, ...await model.getStorefrontOverview() }); }
  catch (error) { return handleFailure(res, error); }
};

export const search = async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    const filters = {
      query: cleanText(body.query, 'Search term', 120),
      make: cleanText(body.make, 'Make', 100),
      model: cleanText(body.model, 'Model', 100),
      bodyType: cleanText(body.bodyType, 'Body type', 80),
      steering: cleanText(body.steering, 'Steering', 20),
      yearFrom: numericFilter(body.yearFrom, 'Minimum year', { integer: true }),
      yearTo: numericFilter(body.yearTo, 'Maximum year', { integer: true }),
      priceFrom: numericFilter(body.priceFrom, 'Minimum price'),
      priceTo: numericFilter(body.priceTo, 'Maximum price'),
      discountMin: numericFilter(body.discountMin, 'Minimum discount'),
      stockCountry: cleanText(body.stockCountry, 'Stock country', 80),
      deal: cleanText(body.deal, 'Deal', 32),
      sellerType: cleanText(body.sellerType, 'Seller type', 32),
      tab: cleanText(body.tab, 'Inventory tab', 32),
    };
    if (filters.yearFrom && filters.yearTo && filters.yearFrom > filters.yearTo) throw badRequest('Minimum year cannot exceed maximum year.');
    if (filters.priceFrom !== null && filters.priceTo !== null && filters.priceFrom > filters.priceTo) throw badRequest('Minimum price cannot exceed maximum price.');
    if (filters.discountMin !== null && filters.discountMin > 100) throw badRequest('Minimum discount cannot exceed 100 percent.');
    const { records, resultCount } = await model.searchAvailableVehicles(filters);
    return res.json({ success: true, records, resultCount });
  } catch (error) { return handleFailure(res, error); }
};

export const getVehicle = async (req, res) => {
  try {
    const record = await model.getAvailableVehicle(validId(req.params.id));
    return record ? res.json({ success: true, record }) : fail(res, 404, 'VEHICLE_NOT_FOUND', 'This vehicle is no longer available.');
  } catch (error) { return handleFailure(res, error); }
};

export const createInquiry = async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    const requestType = body.requestType;
    if (!['Quote', 'Buy Now'].includes(requestType)) throw badRequest('Choose a quote or Buy Now request.');
    const shippingMethod = body.shippingMethod;
    if (!['RORO', 'Container'].includes(shippingMethod)) throw badRequest('Choose RORO or Container shipping.');
    const buyerEmail = cleanText(body.buyerEmail, 'Email', 254, { required: true }).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail)) throw badRequest('Enter a valid email address.');
    const inquiry = await model.createInquiry({
      vehicleId: validId(body.vehicleId), requestType,
      buyerName: cleanText(body.buyerName, 'Name', 180, { required: true }), buyerEmail,
      buyerPhone: cleanText(body.buyerPhone, 'Phone', 40, { required: true }),
      destinationCountry: cleanText(body.destinationCountry, 'Destination country', 80, { required: true }),
      destinationPort: cleanText(body.destinationPort, 'Destination port', 160, { required: true }), shippingMethod,
    });
    if (!inquiry) return fail(res, 409, 'VEHICLE_NOT_AVAILABLE', 'This vehicle is no longer available.');
    return res.status(201).json({ success: true, record: inquiry, message: 'Your request was received. Panda Motors will contact you shortly.' });
  } catch (error) { return handleFailure(res, error); }
};

export const subscribe = async (req, res) => {
  try {
    const email = cleanText(req.body?.email, 'Email', 254, { required: true }).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('Enter a valid email address.');
    await model.subscribeNewsletter(email);
    return res.status(201).json({ success: true, message: 'You are subscribed to Panda Motors updates.' });
  } catch (error) { return handleFailure(res, error); }
};

export const getFavorites = async (req, res) => {
  try { return res.json({ success: true, ids: await model.getFavorites(validClientKey(req.query.clientKey)) }); }
  catch (error) { return handleFailure(res, error); }
};

export const setFavorite = async (req, res) => {
  try {
    const clientKey = validClientKey(req.body?.clientKey);
    const vehicleId = validId(req.body?.vehicleId);
    const favorite = req.body?.favorite;
    if (typeof favorite !== 'boolean') throw badRequest('Favorite state must be true or false.');
    const available = await model.setFavorite({ clientKey, vehicleId, favorite });
    if (favorite && !available) return fail(res, 409, 'VEHICLE_NOT_AVAILABLE', 'This vehicle is no longer available.');
    return res.json({ success: true, favorite });
  } catch (error) { return handleFailure(res, error); }
};

export const voteHelpful = async (req, res) => {
  try {
    const id = validId(req.params.id);
    const result = await model.voteHelpful(id, validClientKey(req.body?.clientKey));
    return result ? res.json({ success: true, helpfulCount: result.helpfulCount }) : fail(res, 404, 'REVIEW_NOT_FOUND', 'This review is no longer available.');
  } catch (error) { return handleFailure(res, error); }
};

export const getRecentlyViewed = async (req, res) => {
  try { return res.json({ success: true, records: await model.getRecentlyViewed(validClientKey(req.query.clientKey)) }); }
  catch (error) { return handleFailure(res, error); }
};

export const recordRecentlyViewed = async (req, res) => {
  try { await model.recordRecentlyViewed(validClientKey(req.body?.clientKey), validId(req.body?.vehicleId)); return res.json({ success: true }); }
  catch (error) { return handleFailure(res, error); }
};
