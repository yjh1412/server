const express = require('express');
const bodyParser = require('body-parser');
const routes = require('./routes');
const userRoutes = require('./routes/userRoutes');
const productRoutes = require('./routes/productRoutes');
const InternalError = require('./routes/InternalErrorRoutes')

const cors = require('cors');

const app = express();
const port = process.env.PORT || 3000;;

// 使用 body-parser 中间件
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cors({
    origin: '*', // 允许所有来源，可以根据需要设置特定来源
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'], // 允许的 HTTP 方法
    allowedHeaders: ['Content-Type', 'Authorization'] // 允许的请求头部
  }
));
// 使用路由
app.use('/', routes);



app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});
