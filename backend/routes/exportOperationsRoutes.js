import express from 'express';
import { protect, adminOnly } from '../middleware/authMiddleware.js';
import { bulkImageUpload } from '../middleware/bulkImageUpload.js';
import {
  overview,
  vehicleController,
  orderController,
  paymentController,
  shipmentController,
  promotionController,
} from '../controllers/exportOperationsController.js';

const router = express.Router();
router.use(protect, adminOnly);

router.get('/overview', overview);

router.get('/vehicles', vehicleController.list);
router.post('/vehicles', vehicleController.create);
router.post('/vehicles/:id/photos', bulkImageUpload, vehicleController.uploadPhotos);
router.patch('/vehicles/:id', vehicleController.update);
router.delete('/vehicles/:id', vehicleController.remove);

router.get('/orders', orderController.list);
router.post('/orders', orderController.create);
router.patch('/orders/:id', orderController.update);
router.delete('/orders/:id', orderController.remove);

router.get('/payments', paymentController.list);
router.post('/payments', paymentController.create);
router.patch('/payments/:id', paymentController.update);
router.delete('/payments/:id', paymentController.remove);

router.get('/shipments', shipmentController.list);
router.post('/shipments', shipmentController.create);
router.patch('/shipments/:id', shipmentController.update);
router.delete('/shipments/:id', shipmentController.remove);

router.get('/promotions', promotionController.list);
router.post('/promotions', promotionController.create);
router.patch('/promotions/:id', promotionController.update);
router.delete('/promotions/:id', promotionController.remove);

export default router;
