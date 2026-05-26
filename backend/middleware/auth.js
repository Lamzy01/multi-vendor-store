// backend/middleware/auth.js
const jwt = require('jsonwebtoken');
const pool = require('../config/database');

const auth = async (req, res, next) => {
    try {
        const token = req.header('Authorization')?.replace('Bearer ', '');
        
        if (!token) {
            throw new Error();
        }

        const decoded = jwt.verify(token, 'your_jwt_secret_key');
        
        // Get user from MySQL
        const [rows] = await pool.query(
            'SELECT id, username, email, role, status FROM users WHERE id = ?',
            [decoded.userId]
        );

        if (rows.length === 0) {
            throw new Error();
        }

        req.user = rows[0];
        next();
    } catch (error) {
        res.status(401).json({ message: 'Please authenticate' });
    }
};

const adminAuth = async (req, res, next) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied. Admin only.' });
        }
        next();
    } catch (error) {
        res.status(403).json({ message: 'Access denied.' });
    }
};

const sellerAuth = async (req, res, next) => {
    try {
        if (req.user.role !== 'seller') {
            return res.status(403).json({ message: 'Access denied. Seller only.' });
        }
        next();
    } catch (error) {
        res.status(403).json({ message: 'Access denied.' });
    }
};

module.exports = { auth, adminAuth, sellerAuth };