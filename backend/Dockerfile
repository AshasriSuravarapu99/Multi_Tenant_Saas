FROM node:18-alpine

WORKDIR /app

# Copy the backend package files
COPY backend/package*.json ./backend/

# Since it's an npm workspace setup, it's safer to copy root package.json if it's there
# But we can just cd into backend and install normally if we only copy backend's package.json
WORKDIR /app/backend

# Install build dependencies for native modules (like sqlite3, bcrypt)
RUN apk add --no-cache python3 make g++

RUN npm install

# Copy all backend code
COPY backend/ .

# We also need the database migrations for runMigrations.js
# The runMigrations.js expects it at ../../../database/migrations
COPY database/ /app/database/

# Expose backend port
EXPOSE 5000

# Start backend server
CMD ["node", "src/server.js"]