// const express = require('express');
// const router = express.Router();
const db = require('../config/db'); // 引入数据库配置文件

exports.getDispensing = (req, res) => {

    res.send('Dispensing Page');
};

exports.getExternalError = (req, res) => {
    
    res.send('External Error Page');
};

exports.getInternalError = (req, res) => {
    const sql = 'SELECT * FROM InternalError';
    db.query(sql, (err, results) => {
        if (err) {
            console.error('Error fetching records:', err);
            return res.status(500).send('Error fetching records');
        }
        res.json(results);
    });
    // res.send('Internal Error Page'); 
};
