// backend/routes/products.js
const express = require('express');
const multer = require('multer');
const path = require('path');
const pool = require('../config/database');
const { auth, sellerAuth } = require('../middleware/auth');

const router = express.Router();

// Multer configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '..', 'uploads', 'products'));
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage,
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Not an image! Please upload an image.'), false);
        }
    },
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB limit
    }
});

// Create product
router.post('/products', auth, sellerAuth, upload.single('image'), async (req, res) => {
    const connection = await pool.getConnection();
    
    try {
        await connection.beginTransaction();
        
        const { name, description, price, category } = req.body;
        
        const [result] = await connection.query(
            'INSERT INTO products (name, description, price, category, image, seller_id) VALUES (?, ?, ?, ?, ?, ?)',
            [
                name,
                description,
                price,
                category,
                req.file ? `/uploads/products/${req.file.filename}` : null,
                req.user.id
            ]
        );

        const [newProduct] = await connection.query(
            'SELECT * FROM products WHERE id = ?',
            [result.insertId]
        );

        await connection.commit();
        
        res.status(201).json(newProduct[0]);
    } catch (error) {
        await connection.rollback();
        console.error('Error creating product:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    } finally {
        connection.release();
    }
});

// Get all products with filters
router.get('/products', async (req, res) => {
    try {
        let query = `
            SELECT p.*, u.username as seller_name 
            FROM products p 
            JOIN users u ON p.seller_id = u.id 
            WHERE p.available = TRUE
        `;
        const params = [];

        if (req.query.category && req.query.category !== 'all') {
            query += ' AND p.category = ?';
            params.push(req.query.category);
        }

        if (req.query.seller) {
            query += ' AND p.seller_id = ?';
            params.push(req.query.seller);
        }

        if (req.query.search) {
            query += ' AND (p.name LIKE ? OR p.description LIKE ?)';
            params.push(`%${req.query.search}%`, `%${req.query.search}%`);
        }

        query += ' ORDER BY p.created_at DESC';

        const [products] = await pool.query(query, params);
        res.json(products);
    } catch (error) {
        console.error('Error fetching products:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get single product
router.get('/products/:id', async (req, res) => {
    try {
        const [products] = await pool.query(
            `SELECT p.*, u.username as seller_name 
             FROM products p 
             JOIN users u ON p.seller_id = u.id 
             WHERE p.id = ?`,
            [req.params.id]
        );

        if (products.length === 0) {
            return res.status(404).json({ message: 'Product not found' });
        }

        res.json(products[0]);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Update product
router.put('/products/:id', auth, sellerAuth, upload.single('image'), async (req, res) => {
    const connection = await pool.getConnection();
    
    try {
        await connection.beginTransaction();

        // Check if product belongs to seller
        const [existing] = await connection.query(
            'SELECT * FROM products WHERE id = ? AND seller_id = ?',
            [req.params.id, req.user.id]
        );

        if (existing.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: 'Product not found or unauthorized' });
        }

        const { name, description, price, category } = req.body;
        
        let updateQuery = 'UPDATE products SET ';
        const updateParams = [];
        const updateFields = [];

        if (name) {
            updateFields.push('name = ?');
            updateParams.push(name);
        }
        if (description) {
            updateFields.push('description = ?');
            updateParams.push(description);
        }
        if (price) {
            updateFields.push('price = ?');
            updateParams.push(price);
        }
        if (category) {
            updateFields.push('category = ?');
            updateParams.push(category);
        }
        if (req.file) {
            updateFields.push('image = ?');
            updateParams.push(`/uploads/products/${req.file.filename}`);
        }

        if (updateFields.length === 0) {
            await connection.rollback();
            return res.status(400).json({ message: 'No fields to update' });
        }

        updateQuery += updateFields.join(', ');
        updateQuery += ' WHERE id = ? AND seller_id = ?';
        updateParams.push(req.params.id, req.user.id);

        await connection.query(updateQuery, updateParams);

        const [updatedProduct] = await connection.query(
            'SELECT * FROM products WHERE id = ?',
            [req.params.id]
        );

        await connection.commit();
        res.json(updatedProduct[0]);
    } catch (error) {
        await connection.rollback();
        console.error('Error updating product:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    } finally {
        connection.release();
    }
});

// Delete product
router.delete('/products/:id', auth, sellerAuth, async (req, res) => {
    const connection = await pool.getConnection();
    
    try {
        await connection.beginTransaction();

        const [result] = await connection.query(
            'DELETE FROM products WHERE id = ? AND seller_id = ?',
            [req.params.id, req.user.id]
        );

        if (result.affectedRows === 0) {
            await connection.rollback();
            return res.status(404).json({ message: 'Product not found or unauthorized' });
        }

        await connection.commit();
        res.json({ message: 'Product deleted successfully' });
    } catch (error) {
        await connection.rollback();
        console.error('Error deleting product:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    } finally {
        connection.release();
    }
});

module.exports = router;