// backend/server.js
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();

// Serve static files from frontend folder
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Middleware
app.use(cors());
app.use(express.json());

// API Routes
app.use('/api', require('./backend/routes/auth'));
app.use('/api', require('./backend/routes/products'));
app.use('/api', require('./backend/routes/orders'));
app.use('/api', require('./backend/routes/admin'));

// Serve index.html for the root route
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

// Handle 404
app.use((req, res) => {
    res.status(404).json({ message: 'Route not found' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`✅ Server running on http://localhost:${PORT}`);
    console.log(`📁 Frontend: http://localhost:${PORT}`);
    console.log(`🔌 API: http://localhost:${PORT}/api`);
});