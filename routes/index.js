// const express = require('express');
// const router = express.Router();
// const db = require('../config/db'); // 引入数据库配置文件

// // 定义根路由
// router.get('/', (req, res) => {
//     res.send('Hello from Express!');
// });



// module.exports = router; 

const express = require('express');
const router = express.Router();

const homeRoutes = require('./home');
const aboutRoutes = require('./about');
const dataStoreRoutes = require('./dataStore');
const distributionRoutes = require('./distribution');
const dispensingRoutes = require('./dispensing');
const DrugInventoryRoutes = require('./DrugInventory');

router.use('/', homeRoutes);
router.use('/', aboutRoutes);
router.use('/', dataStoreRoutes);
router.use('/', distributionRoutes);
router.use('/', dispensingRoutes);
router.use('/', DrugInventoryRoutes);





module.exports = router; 
