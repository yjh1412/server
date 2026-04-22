const express = require('express');
const router = express.Router();
const dataStoreController = require('../controllers/dataStoreController');

router.get('/dataStore', dataStoreController.getDataStore);
router.get('/dataStore/drugInteraction', dataStoreController.getDrugInteraction);
router.get('/dataStore/offLabel', dataStoreController.getOffLabel);
router.get('/dataStore/pharmacyQuery', dataStoreController.getPharmacyQuery);

module.exports = router;
