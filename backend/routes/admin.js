// backend/routes/admin.js
const express = require('express');
const pool = require('../config/database');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

// Get users by role
router.get('/admin/users', auth, adminAuth, async (req, res) => {
    try {
        let query = 'SELECT id, username, email, role, status, created_at FROM users WHERE 1=1';
        const params = [];

        if (req.query.role) {
            query += ' AND role = ?';
            params.push(req.query.role);
        }

        // Don't return other admins
        query += ' AND id != ?';
        params.push(req.user.id);

        query += ' ORDER BY created_at DESC';

        const [users] = await pool.query(query, params);
        res.json(users);
    } catch (error) {
        console.error('Error fetching users:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Update user status
router.put('/admin/users/:id/status', auth, adminAuth, async (req, res) => {
    try {
        const { status } = req.body;
        
        if (!['active', 'suspended'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        const [result] = await pool.query(
            'UPDATE users SET status = ? WHERE id = ? AND id != ?',
            [status, req.params.id, req.user.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'User not found' });
        }

        const [updatedUser] = await pool.query(
            'SELECT id, username, email, role, status, created_at FROM users WHERE id = ?',
            [req.params.id]
        );

        res.json(updatedUser[0]);
    } catch (error) {
        console.error('Error updating user status:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Delete user
router.delete('/admin/users/:id', auth, adminAuth, async (req, res) => {
    const connection = await pool.getConnection();
    
    try {
        await connection.beginTransaction();

        // Don't allow deleting yourself
        if (req.params.id === req.user.id.toString()) {
            await connection.rollback();
            return res.status(400).json({ message: 'Cannot delete yourself' });
        }

        // Delete user's products first (if seller)
        await connection.query(
            'DELETE FROM products WHERE seller_id = ?',
            [req.params.id]
        );

        // Delete user
        const [result] = await connection.query(
            'DELETE FROM users WHERE id = ?',
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            await connection.rollback();
            return res.status(404).json({ message: 'User not found' });
        }

        await connection.commit();
        res.json({ message: 'User deleted successfully' });
    } catch (error) {
        await connection.rollback();
        console.error('Error deleting user:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    } finally {
        connection.release();
    }
});

// Get dashboard statistics
router.get('/admin/stats', auth, adminAuth, async (req, res) => {
    try {
        const [totalSellers] = await pool.query(
            'SELECT COUNT(*) as count FROM users WHERE role = ?',
            ['seller']
        );
        
        const [totalBuyers] = await pool.query(
            'SELECT COUNT(*) as count FROM users WHERE role = ?',
            ['buyer']
        );
        
        const [totalOrders] = await pool.query(
            'SELECT COUNT(*) as count FROM orders'
        );
        
        const [totalRevenue] = await pool.query(
            'SELECT COALESCE(SUM(total_amount), 0) as total FROM orders WHERE status != ?',
            ['cancelled']
        );
        
        const [recentOrders] = await pool.query(
            `SELECT o.*, u1.username as buyer_name, u2.username as seller_name
             FROM orders o
             JOIN users u1 ON o.buyer_id = u1.id
             JOIN users u2 ON o.seller_id = u2.id
             ORDER BY o.created_at DESC
             LIMIT 10`
        );

        res.json({
            totalSellers: totalSellers[0].count,
            totalBuyers: totalBuyers[0].count,
            totalOrders: totalOrders[0].count,
            totalRevenue: totalRevenue[0].total,
            recentOrders
        });
    } catch (error) {
        console.error('Error fetching stats:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

module.exports = router;