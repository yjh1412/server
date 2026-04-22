
const express = require('express');
const router = express.Router();
const dispensingController = require('../controllers/dispensingController');

router.get('/dispensing', dispensingController.getDispensing);
router.get('/dispensing/externalError', dispensingController.getExternalError);
router.get('/dispensing/internalError', dispensingController.getInternalError);

module.exports = router;
