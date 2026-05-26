// backend/routes/orders.js
const express = require('express');
const pool = require('../config/database');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Create order
router.post('/orders', auth, async (req, res) => {
    const connection = await pool.getConnection();
    
    try {
        await connection.beginTransaction();

        const { products, paymentMethod } = req.body;
        
        if (!products || products.length === 0) {
            return res.status(400).json({ message: 'No products in order' });
        }

        let totalAmount = 0;
        let sellerId = null;

        // Calculate total and get seller
        for (let item of products) {
            const [productRows] = await connection.query(
                'SELECT * FROM products WHERE id = ? AND available = TRUE',
                [item.productId]
            );

            if (productRows.length === 0) {
                await connection.rollback();
                return res.status(404).json({ 
                    message: `Product ${item.productId} not found or unavailable` 
                });
            }

            const product = productRows[0];
            
            if (!sellerId) {
                sellerId = product.seller_id;
            }

            totalAmount += product.price * item.quantity;
        }

        // Create order
        const [orderResult] = await connection.query(
            'INSERT INTO orders (buyer_id, seller_id, total_amount, payment_method, status) VALUES (?, ?, ?, ?, ?)',
            [req.user.id, sellerId, totalAmount, paymentMethod, 'pending']
        );

        const orderId = orderResult.insertId;

        // Create order items
        for (let item of products) {
            const [productRows] = await connection.query(
                'SELECT price FROM products WHERE id = ?',
                [item.productId]
            );
            
            await connection.query(
                'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)',
                [orderId, item.productId, item.quantity, productRows[0].price]
            );
        }

        await connection.commit();

        // Fetch created order with details
        const [orders] = await connection.query(
            `SELECT o.*, 
                    u1.username as buyer_name,
                    u2.username as seller_name
             FROM orders o
             JOIN users u1 ON o.buyer_id = u1.id
             JOIN users u2 ON o.seller_id = u2.id
             WHERE o.id = ?`,
            [orderId]
        );

        const order = orders[0];

        // Get order items
        const [items] = await connection.query(
            `SELECT oi.*, p.name as product_name, p.image as product_image
             FROM order_items oi
             JOIN products p ON oi.product_id = p.id
             WHERE oi.order_id = ?`,
            [orderId]
        );

        order.items = items;

        res.status(201).json(order);
    } catch (error) {
        await connection.rollback();
        console.error('Error creating order:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    } finally {
        connection.release();
    }
});

// Get orders based on user role
router.get('/orders', auth, async (req, res) => {
    try {
        let query;
        let params = [];

        if (req.user.role === 'buyer') {
            query = `
                SELECT o.*, u.username as seller_name
                FROM orders o
                JOIN users u ON o.seller_id = u.id
                WHERE o.buyer_id = ?
                ORDER BY o.created_at DESC
            `;
            params = [req.user.id];
        } else if (req.user.role === 'seller') {
            query = `
                SELECT o.*, u.username as buyer_name
                FROM orders o
                JOIN users u ON o.buyer_id = u.id
                WHERE o.seller_id = ?
                ORDER BY o.created_at DESC
            `;
            params = [req.user.id];
        } else if (req.user.role === 'admin') {
            query = `
                SELECT o.*, 
                       u1.username as buyer_name, u1.email as buyer_email,
                       u2.username as seller_name, u2.email as seller_email
                FROM orders o
                JOIN users u1 ON o.buyer_id = u1.id
                JOIN users u2 ON o.seller_id = u2.id
                ORDER BY o.created_at DESC
            `;
        }

        const [orders] = await pool.query(query, params);

        // Get items for each order
        for (let order of orders) {
            const [items] = await pool.query(
                `SELECT oi.*, p.name as product_name
                 FROM order_items oi
                 JOIN products p ON oi.product_id = p.id
                 WHERE oi.order_id = ?`,
                [order.id]
            );
            order.items = items;
        }

        res.json(orders);
    } catch (error) {
        console.error('Error fetching orders:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Update order status
router.put('/orders/:id/status', auth, async (req, res) => {
    try {
        const { status } = req.body;
        const validStatuses = ['pending', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled'];
        
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        let query = 'UPDATE orders SET status = ? WHERE id = ?';
        let params = [status, req.params.id];

        // Sellers can only update their own orders
        if (req.user.role === 'seller') {
            query += ' AND seller_id = ?';
            params.push(req.user.id);
        }

        const [result] = await pool.query(query, params);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Order not found or unauthorized' });
        }

        const [updatedOrder] = await pool.query(
            'SELECT * FROM orders WHERE id = ?',
            [req.params.id]
        );

        res.json(updatedOrder[0]);
    } catch (error) {
        console.error('Error updating order status:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

module.exports = router;