const express = require('express');
const router = express.Router();

// 示例产品路由
router.get('/products', (req, res) => {
  res.send('获取所有产品');
});

router.post('/products', (req, res) => {
  res.send('创建一个新产品');
});

module.exports = router;
