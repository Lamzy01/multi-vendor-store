// backend/config/database.js
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
    host: 'localhost',
    port: 3306,           // Default XAMPP MySQL port
    user: 'root',         // Default XAMPP username
    password: '',         // Default XAMPP password (empty)
    database: 'hallmark_cafeteria',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Test connection
pool.getConnection()
    .then(connection => {
        console.log('✅ MySQL Database connected successfully');
        console.log('📊 Database: hallmark_cafeteria');
        connection.release();
    })
    .catch(err => {
        console.error('❌ Error connecting to MySQL:', err.message);
        console.error('Make sure XAMPP MySQL service is running!');
    });

module.exports = pool;