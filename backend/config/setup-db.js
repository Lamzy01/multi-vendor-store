// backend/config/setup-db.js
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

async function setupDatabase() {
    try {
        // First connect without database to create it
        const connection = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: ''
        });

        // Read and execute schema
        const schema = fs.readFileSync(
            path.join(__dirname, '..', 'schema.sql'), 
            'utf8'
        );
        
        // Split by semicolon and execute each statement
        const statements = schema.split(';').filter(stmt => stmt.trim());
        
        for (let statement of statements) {
            if (statement.trim()) {
                await connection.query(statement);
            }
        }

        // Generate admin password
        const hashedPassword = await bcrypt.hash('admin123', 10);
        
        // Update admin password
        await connection.query(
            'UPDATE users SET password = ? WHERE email = ?',
            [hashedPassword, 'admin@hallmark.com']
        );

        console.log('Database setup completed successfully!');
        console.log('Admin credentials: admin@hallmark.com / admin123');
        
        await connection.end();
        process.exit(0);
    } catch (error) {
        console.error('Error setting up database:', error);
        process.exit(1);
    }
}

setupDatabase();