const express = require('express');
const router = express.Router();
const db = require('../config/db');

// 辅助函数：获取数据库连接（兼容连接池和单连接模式）
const getConnection = (callback) => {
    if (typeof db.getConnection === 'function') {
        db.getConnection(callback);
    } else {
        // 如果是单连接模式，直接使用 db，并模拟 release 方法防止报错
        const connection = {
            query: (...args) => db.query(...args),
            beginTransaction: (...args) => db.beginTransaction(...args),
            commit: (...args) => db.commit(...args),
            rollback: (...args) => db.rollback(...args),
            release: () => { } // 空函数，因为单连接不需要释放
        };
        callback(null, connection);
    }
};

// 1. 获取所有盘点数据 (包含药品列表和任务列表)
router.get('/DrugInventory', (req, res) => {
    db.query('SELECT * FROM inventory_items', (err, items) => {
        if (err) {
            console.error('获取数据失败 (inventory_items):', err);
            return res.status(500).send('Server Error');
        }
        db.query('SELECT * FROM inventory_tasks', (err, tasks) => {
            if (err) {
                console.error('获取数据失败 (inventory_tasks):', err);
                return res.status(500).send('Server Error');
            }

            // 确保 itemIds 是数组格式 (从 JSON 字段读取)
            const parsedTasks = tasks.map(t => ({
                ...t,
                itemIds: typeof t.itemIds === 'string' ? JSON.parse(t.itemIds) : t.itemIds
            }));

            res.json({ items, tasks: parsedTasks });
        });
    });
});

// 获取包装规格列表
router.get('/DrugInventory/specs', (req, res) => {
    db.query('SELECT * FROM drug_packaging_specs', (err, rows) => {
        if (err) {
            console.error('获取规格失败:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

// 保存包装规格列表 (全量保存策略)
router.post('/DrugInventory/specs', (req, res) => {
    const specs = req.body; // 数组

    getConnection((err, connection) => {
        if (err) return res.status(500).json({ error: 'Database connection failed' });

        connection.beginTransaction(err => {
            if (err) { connection.release(); return res.status(500).json({ error: 'Transaction failed' }); }

            // 简单策略：先清空再插入
            connection.query('DELETE FROM drug_packaging_specs', (err) => {
                if (err) return connection.rollback(() => { connection.release(); res.status(500).json({ error: err.message }); });

                const insertAndCommit = () => {
                    connection.commit(err => {
                        if (err) return connection.rollback(() => { connection.release(); res.status(500).json({ error: 'Commit failed' }); });
                        connection.release();
                        res.json({ success: true, count: specs ? specs.length : 0 });
                    });
                };

                if (specs && specs.length > 0) {
                    const values = specs.map(s => [
                        s.code,
                        s.name,
                        s.spec,
                        s.packSize || s.pack_size || 1,
                        s.unit || '支',
                        s.largeUnit || s.large_unit || null
                    ]);
                    connection.query('INSERT INTO drug_packaging_specs (code, name, spec, pack_size, unit, large_unit) VALUES ?', [values], (err) => {
                        if (err) return connection.rollback(() => { connection.release(); res.status(500).json({ error: err.message }); });
                        insertAndCommit();
                    });
                } else {
                    insertAndCommit();
                }
            });
        });
    });
});

// 2. 导入 CSV 数据 (会清空旧数据)
router.post('/DrugInventory/import', (req, res) => {
    const items = req.body;
    if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).send('无效的数据');
    }

    getConnection((err, connection) => {
        if (err) {
            console.error('数据库连接失败:', err);
            return res.status(500).send('Database Error');
        }

        connection.beginTransaction(err => {
            if (err) {
                console.error('开启事务失败:', err);
                connection.release();
                return res.status(500).send('Transaction Error');
            }

            connection.query('TRUNCATE TABLE inventory_items', (err) => {
                if (err) {
                    console.error('清空 inventory_items 失败:', err);
                    return connection.rollback(() => { connection.release(); res.status(500).send('Import failed: Truncate items'); });
                }

                connection.query('TRUNCATE TABLE inventory_tasks', (err) => {
                    if (err) {
                        console.error('清空 inventory_tasks 失败:', err);
                        return connection.rollback(() => { connection.release(); res.status(500).send('Import failed: Truncate tasks'); });
                    }

                    const sql = 'INSERT INTO inventory_items (code, name, spec, location, stock, actual) VALUES ?';
                    const values = items.map(item => [item.code, item.name, item.spec, item.location, item.stock, item.actual]);

                    connection.query(sql, [values], (err) => {
                        if (err) {
                            console.error('插入数据失败:', err);
                            return connection.rollback(() => { connection.release(); res.status(500).send('Import failed: Insert items'); });
                        }

                        connection.commit(err => {
                            if (err) {
                                console.error('提交事务失败:', err);
                                return connection.rollback(() => { connection.release(); res.status(500).send('Commit failed'); });
                            }
                            connection.release();
                            res.send('导入成功');
                        });
                    });
                });
            });
        });
    });
});

// 3. 保存分发的子任务
router.post('/DrugInventory/tasks', (req, res) => {
    const tasks = req.body;

    getConnection((err, connection) => {
        if (err) {
            console.error('数据库连接失败:', err);
            return res.status(500).send('Database Error');
        }

        connection.beginTransaction(err => {
            if (err) {
                console.error('开启事务失败:', err);
                connection.release();
                return res.status(500).send('Transaction Error');
            }

            connection.query('TRUNCATE TABLE inventory_tasks', (err) => {
                if (err) {
                    console.error('清空 inventory_tasks 失败:', err);
                    return connection.rollback(() => { connection.release(); res.status(500).send('Save failed'); });
                }

                if (tasks.length > 0) {
                    const sql = 'INSERT INTO inventory_tasks (id, name, locationPrefix, itemIds) VALUES ?';
                    const values = tasks.map(t => [t.id, t.name, t.locationPrefix, JSON.stringify(t.itemIds)]);

                    connection.query(sql, [values], (err) => {
                        if (err) {
                            console.error('插入任务失败:', err);
                            return connection.rollback(() => { connection.release(); res.status(500).send('Save failed'); });
                        }
                        commitTransaction(connection, res, '任务保存成功');
                    });
                } else {
                    commitTransaction(connection, res, '任务保存成功');
                }
            });
        });
    });
});

// 4. 更新单个药品的实盘数量 (实时更新)
router.post('/DrugInventory/update', (req, res) => {
    const { id, actual } = req.body;
    const sql = 'UPDATE inventory_items SET actual = ? WHERE id = ?';
    db.query(sql, [actual, id], (err) => {
        if (err) {
            console.error('更新失败:', err);
            return res.status(500).send('更新失败');
        }
        res.send('更新成功');
    });
});

// 5. 重置盘点 (保留药品，清空实盘数和任务)
router.post('/DrugInventory/reset', (req, res) => {
    getConnection((err, connection) => {
        if (err) {
            console.error('数据库连接失败:', err);
            return res.status(500).send('Database Error');
        }

        connection.beginTransaction(err => {
            if (err) {
                console.error('开启事务失败:', err);
                connection.release();
                return res.status(500).send('Transaction Error');
            }

            connection.query('UPDATE inventory_items SET actual = NULL', (err) => {
                if (err) {
                    console.error('重置 inventory_items 失败:', err);
                    return connection.rollback(() => { connection.release(); res.status(500).send('Reset failed'); });
                }

                connection.query('TRUNCATE TABLE inventory_tasks', (err) => {
                    if (err) {
                        console.error('清空 inventory_tasks 失败:', err);
                        return connection.rollback(() => { connection.release(); res.status(500).send('Reset failed'); });
                    }
                    commitTransaction(connection, res, '重置成功');
                });
            });
        });
    });
});

function commitTransaction(connection, res, successMessage) {
    connection.commit(err => {
        if (err) {
            console.error('提交事务失败:', err);
            return connection.rollback(() => {
                connection.release();
                res.status(500).send('Commit failed');
            });
        }
        connection.release();
        res.send(successMessage);
    });
}

// ====== 获取辅助数据 (退药、破损、停嘱、结余) ======
router.get('/DrugInventory/extras', (req, res) => {
    const queries = [
        new Promise((resolve, reject) => db.query('SELECT * FROM inventory_returns', (err, rows) => err ? reject(err) : resolve(rows))),
        new Promise((resolve, reject) => db.query('SELECT * FROM inventory_damages', (err, rows) => err ? reject(err) : resolve(rows))),
        new Promise((resolve, reject) => db.query('SELECT * FROM inventory_stops', (err, rows) => err ? reject(err) : resolve(rows))),
        new Promise((resolve, reject) => db.query('SELECT * FROM inventory_surplus', (err, rows) => err ? reject(err) : resolve(rows))), // 新增结余表
        new Promise((resolve, reject) => db.query('SELECT * FROM inventory_overages', (err, rows) => err ? reject(err) : resolve(rows))) // 👈 1. 新增盘盈表查询
    ];

    Promise.all(queries)
        .then(([returns, damages, stops, surplus, overages]) => {
            res.json({ returns, damages, stops, surplus, overages }); // 👈 2. 将 overages 返回给前端
        })
        .catch(err => {
            console.error('获取辅助数据失败:', err);
            res.status(500).send('Server Error');
        });
});

// ====== 通用导入/保存辅助数据 ======
router.post('/DrugInventory/importExtra/:type', (req, res) => {
    const type = req.params.type;
    const items = req.body;

    // 映射表名 (加入了 surplus 和 overages)
    const tableMap = {
        'returns': 'inventory_returns',
        'damages': 'inventory_damages',
        'stops': 'inventory_stops',
        'surplus': 'inventory_surplus',
        'overages': 'inventory_overages' // 👈 新增盘盈表映射
    };

    const tableName = tableMap[type];
    if (!tableName) return res.status(400).send('未知的表类型');

    // ... 下面的 getConnection 代码保持原样不变

    getConnection((err, connection) => {
        if (err) return res.status(500).send('Database Error');
        connection.beginTransaction(err => {
            if (err) { connection.release(); return res.status(500).send('Transaction Error'); }
            connection.query(`TRUNCATE TABLE ${tableName}`, (err) => {
                if (err) return connection.rollback(() => { connection.release(); res.status(500).send('Truncate failed'); });
                if (items && items.length > 0) {
                    const sql = `INSERT INTO ${tableName} (code, name, spec, qty) VALUES ?`;
                    const values = items.map(item => [item.code, item.name, item.spec, item.qty]);
                    connection.query(sql, [values], (err) => {
                        if (err) return connection.rollback(() => { connection.release(); res.status(500).send('Insert failed'); });
                        commitTransaction(connection, res, '导入成功');
                    });
                } else {
                    commitTransaction(connection, res, '导入成功(清空数据)');
                }
            });
        });
    });
});

// ====== 新增：单条插入盘盈药品 ======
router.post('/DrugInventory/addItem', (req, res) => {
    const { code, name, spec, location, actual } = req.body;

    // 理论库存 stock 设为 0，实盘 actual 为用户填入的数量
    const sql = 'INSERT INTO inventory_items (code, name, spec, location, stock, actual) VALUES (?, ?, ?, ?, 0, ?)';

    db.query(sql, [code, name, spec, location, actual], (err, result) => {
        if (err) {
            console.error('新增药品失败:', err);
            return res.status(500).send('Insert failed');
        }
        // 关键：返回数据库自动生成的最新 ID，给前端追加到任务单里
        res.json({ id: result.insertId });
    });
});

// ====== 新增：一键清空所有 5 个辅助表 ======
router.post('/DrugInventory/clearExtras', (req, res) => {
    getConnection((err, connection) => {
        if (err) return res.status(500).send('Database Error');
        connection.beginTransaction(err => {
            if (err) { connection.release(); return res.status(500).send('Transaction Error'); }

            // 👈 在数组最后加上 'inventory_overages'
            const tables = ['inventory_returns', 'inventory_damages', 'inventory_stops', 'inventory_surplus', 'inventory_overages'];
            let completed = 0;

            tables.forEach(table => {
                connection.query(`TRUNCATE TABLE ${table}`, (err) => {
                    if (err) {
                        return connection.rollback(() => { connection.release(); res.status(500).send(`Truncate ${table} failed`); });
                    }
                    completed++;
                    if (completed === tables.length) {
                        commitTransaction(connection, res, '全部辅助表已清空');
                    }
                });
            });
        });
    });
});

module.exports = router;
