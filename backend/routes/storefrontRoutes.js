import express from 'express';
import { createInquiry, getFavorites, getOverview, getRecentlyViewed, getVehicle, recordRecentlyViewed, search, setFavorite, subscribe, voteHelpful } from '../controllers/storefrontController.js';

const router = express.Router();
router.get('/overview', getOverview);
router.post('/search', search);
router.get('/vehicles/:id', getVehicle);
router.post('/inquiries', createInquiry);
router.post('/newsletter', subscribe);
router.get('/favorites', getFavorites);
router.put('/favorites', setFavorite);
router.post('/testimonials/:id/helpful', voteHelpful);
router.get('/recently-viewed', getRecentlyViewed);
router.post('/recently-viewed', recordRecentlyViewed);

export default router;
