const pool = require('../config/database');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const { v4: uuidv4 } = require('uuid');

async function runSeeds() {
  const client = await pool.connect();
  try {
    console.log('Starting database seeding...');
    
    // Generate password hashes
    const superAdminHash = await bcrypt.hash('Admin@123', 10);
    const demoAdminHash = await bcrypt.hash('Demo@123', 10);
    const userHash = await bcrypt.hash('User@123', 10);
    
    await client.query('BEGIN');
    
    // Insert Super Admin
    await client.query(
      `INSERT INTO users (id, tenant_id, email, password_hash, full_name, role, is_active) 
       VALUES ($1, NULL, $2, $3, $4, $5, $6)
       ON CONFLICT(id) DO NOTHING`,
      ['00000000-0000-0000-0000-000000000001', 'superadmin@system.com', superAdminHash, 'Super Admin', 'super_admin', true]
    );
    
    await client.query('COMMIT');
    
    console.log('✓ Seed data loaded successfully!');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Seeding error:', error);
    throw error;
  } finally {
    client.release();
  }
}

// Run if called directly
if (require.main === module) {
  runSeeds()
    .then(() => {
      console.log('Seeding finished');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Seeding failed:', error);
      process.exit(1);
    });
}

module.exports = runSeeds;

