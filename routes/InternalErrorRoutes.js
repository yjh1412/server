const express = require('express');
const router = express.Router();
const db = require('../config/db'); // 引入数据库配置文件

// 示例用户路由
router.get('/Dispensing/InternalError', (req, res) => { 
    const sql = 'SELECT * FROM InternalError';
    db.query(sql, (err, results) => {
        if (err) {
            console.error('Error fetching records:', err);
            return res.status(500).send('Error fetching records');
        }
        res.json(results);
    });
});

router.post('/Dispensing/InternalError', (req, res) => {
//   res.send('创建一个新用户');
  const newRecord = req.body;

  const sql = 'INSERT INTO InternalError SET ?';
  db.query(sql, newRecord, (err, result) => {
      if (err) {
          console.error('Error inserting record:', err);
          res.status(500).send('Error adding record');
          return;
      }
      res.send('Record added successfully');
  });
});

module.exports = router;