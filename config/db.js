const mysql = require('mysql');

// 创建数据库连接配置
const dbConfig = {
    host: 'localhost',
    user: 'root',
    password: '123456',
    database: 'myDatabase'
};

// 创建数据库连接
const db = mysql.createConnection(dbConfig);

// 连接数据库
db.connect(err => {
    if (err) {
        console.error('Database connection error:', err);
        process.exit(1);
    }
    console.log('MySQL Connected...');
});

module.exports = db;
