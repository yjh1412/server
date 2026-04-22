const express = require('express');
const router = express.Router();
const distributionController = require('../controllers/distributionController');

router.get('/distribution', distributionController.getDistribution);
router.get('/distribution/damageRegistration', distributionController.getDamageRegistration);
router.get('/distribution/expirationMaintenance', distributionController.getExpirationMaintenance);

module.exports = router;
