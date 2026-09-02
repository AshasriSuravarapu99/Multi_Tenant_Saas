const path = require('path');
const { Pool } = require('pg');

let pool;

if (process.env.DB_HOST || process.env.DATABASE_URL) {
  // Use real PostgreSQL
  console.log('Connecting to PostgreSQL database...');
  
  let poolConfig;
  
  if (process.env.DATABASE_URL) {
    poolConfig = { 
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false } // Required for Supabase, Render, Heroku
    };
  } else {
    poolConfig = {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT || 5432,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    };
  }

  pool = new Pool(poolConfig);
  
  pool.on('error', (err) => {
    console.error('Unexpected error on idle PostgreSQL client', err);
    process.exit(-1);
  });
  
} else {
  // Fallback to SQLite shim for local development
  const sqlite3 = require('sqlite3').verbose();
  console.log('Falling back to SQLite database (PostgreSQL Shim)');
  const dbPath = path.resolve(__dirname, '../../database.sqlite');
  const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
      console.error('Could not connect to SQLite database', err);
    } else {
      db.run("PRAGMA foreign_keys = ON;");
    }
  });

  pool = {
    connect: async () => ({
      query: pool.query,
      release: () => {},
    }),
    query: (text, params) => {
      return new Promise((resolve, reject) => {
        let sqliteText = text;
        if (params && params.length > 0) {
          sqliteText = text.replace(/\$\d+/g, '?');
        }
        sqliteText = sqliteText.replace(/ILIKE/g, 'LIKE');
        
        const isSelect = sqliteText.trim().toUpperCase().startsWith('SELECT');

        if (isSelect) {
          db.all(sqliteText, params || [], function (err, rows) {
            if (err) reject(err);
            else resolve({ rows: rows || [], rowCount: rows ? rows.length : 0 });
          });
        } else {
          db.run(sqliteText, params || [], function (err) {
            if (err) {
              if (err.message.includes('UNIQUE constraint failed')) {
                 err.code = '23505';
              }
              reject(err);
            } else {
              resolve({ rows: [], rowCount: this.changes });
            }
          });
        }
      });
    },
    on: (event, cb) => {
      if (event === 'connect') setTimeout(cb, 100);
      else if (event === 'error') db.on('error', cb);
    }
  };
}

module.exports = pool;
