# Multi-Tenant SaaS Platform

A fully containerized, production-ready **Multi-Tenant SaaS Platform** built with **Node.js, Express, React, PostgreSQL, and Docker**. Designed to demonstrate **secure multi-tenancy, role-based access control (RBAC), automatic database migrations, email invitations via SMTP, and persistent containerized deployment**.

---

## 📸 Database Schema & Architecture

### Database ERD (Entity Relationship Diagram)

![Database ERD Schema](docs/images/database_schema.png)

#### Database Schema Overview

| Table | Description | Primary Key | Key Foreign Keys / Fields |
|---|---|---|---|
| **`tenants`** | Stores tenant workspaces and subscription limits | `id` (UUID) | `subdomain`, `subscription_plan`, `max_users`, `max_projects` |
| **`users`** | Stores user accounts across all tenants & super admins | `id` (UUID) | `tenant_id` -> `tenants(id)`, `role`, `invitation_status`, `is_active` |
| **`projects`** | Tenant-isolated projects | `id` (UUID) | `tenant_id` -> `tenants(id)`, `created_by` -> `users(id)`, `status` |
| **`tasks`** | Tasks belonging to specific projects | `id` (UUID) | `project_id` -> `projects(id)`, `tenant_id` -> `tenants(id)`, `priority`, `status` |
| **`task_assignees`** | Many-to-many task assignments | (`task_id`, `user_id`) | `task_id` -> `tasks(id)`, `user_id` -> `users(id)` |
| **`audit_logs`** | Activity logging for security compliance | `id` (UUID) | `tenant_id`, `user_id`, `action`, `resource_type`, `ip_address` |

---

## ✨ Features

- **Multi-Tenant Architecture**: Strict data isolation by `tenant_id` at database query level.
- **Role-Based Access Control (RBAC)**:
  - 👑 **`super_admin`**: System-wide access, tenant management, global audit logs.
  - 🛡️ **`tenant_admin`**: Manage organization users, projects, tasks, and settings.
  - 👤 **`user`**: Member view with access to tenant projects and assigned tasks.
- **Authentication & Security**:
  - JWT token authentication with configurable expiration.
  - Password hashing with `bcrypt`.
  - Self-service **Change Password** feature for all users.
  - CORS security & protection against Parameter Pollution.
- **User Invitations & Activation**:
  - Admin invites new members with initial roles.
  - Automatic SMTP email notifications via Gmail / Nodemailer.
  - Pending invitation status badge + activation link (`/mock-email/:userId`).
- **Project & Task Management**:
  - Project filtering (Active, Archived, Completed).
  - Multi-assignee task distribution.
  - Interactive task status updates (To Do, In Progress, Completed).
- **Automated DevOps & Seeding**:
  - Automatic PostgreSQL schema migration & seed data initialization on backend startup.
  - Single-command container deployment with Docker Compose.

---

## 🛠️ Technology Stack

| Layer | Technology |
|---|---|
| **Frontend** | React, React Router v6, Axios, Vanilla CSS design system |
| **Backend** | Node.js (v18), Express.js, JWT, bcrypt, Nodemailer |
| **Database** | PostgreSQL 15 |
| **DevOps** | Docker, Docker Compose, Alpine Linux images |

---

## 📁 Project Structure

```
multi-tenant-saas-project/
├── backend/
│   ├── src/
│   │   ├── config/         # Database & JWT configuration
│   │   ├── controllers/    # Auth, Tenant, User, Project, Task controllers
│   │   ├── middleware/     # Auth & tenant isolation middleware
│   │   ├── routes/         # API endpoint routes
│   │   ├── utils/          # Email service, migrations, seeds, logger
│   │   └── server.js       # Express server initialization
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/     # Navbar & UI components
│   │   ├── context/        # AuthContext provider
│   │   ├── pages/          # Login, Register, Dashboard, Projects, Users, Tenants
│   │   ├── services/       # Axios API client
│   │   └── App.jsx
│   ├── Dockerfile
│   └── package.json
├── database/
│   └── migrations/         # PostgreSQL DDL migrations
├── docs/
│   ├── images/             # ERD & System Architecture diagrams
│   ├── API.md              # API documentation
│   ├── PRD.md              # Product Requirements Document
│   └── architecture.md     # Architecture specifications
├── docker-compose.yml      # Multi-container service orchestrator
└── submission.json         # Evaluation credentials
```

---

## 🚀 Quick Start (Docker Compose)

### 1. Prerequisites
- Docker Engine & Docker Compose installed on your system.

### 2. Run Application

```bash
docker compose up -d --build
```

This single command will:
1. Build and start PostgreSQL `database` (Port `5432`).
2. Build and start Express `backend` (Port `5000`).
3. Build and start React `frontend` (Port `3000`).
4. Automatically execute database migrations and seed default administrative data.

---

## 🌐 Ports & Access Points

| Service | Host URL | Description |
|---|---|---|
| **Frontend Web App** | [http://localhost:3000](http://localhost:3000) | Main application UI |
| **Backend API** | [http://localhost:5000/api](http://localhost:5000/api) | API Base URL |
| **API Health Check** | [http://localhost:5000/api/health](http://localhost:5000/api/health) | Container health endpoint |

---

## 🔑 Default Test Credentials

| Role | Subdomain | Email | Password |
|---|---|---|---|
| **Super Admin** | *(Leave blank)* | `superadmin@system.com` | `Admin@123` |
| **Tenant Admin** | `demo` | `admin@demo.com` | `Demo@123` |
| **Tenant User** | `demo` | `user@demo.com` | `User@123` |

---

## 🔑 Environment Variables (`backend/.env`)

```env
# Server
NODE_ENV=production
PORT=5000
FRONTEND_URL=http://localhost:3000

# Security
JWT_SECRET=your_64_character_jwt_secret_key
JWT_EXPIRES_IN=24h

# Database (Docker service name)
DB_HOST=database
DB_PORT=5432
DB_NAME=saas_db
DB_USER=postgres
DB_PASSWORD=postgres

# SMTP Email Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-16-char-app-password
SMTP_FROM='Multi-Tenant SaaS <your-email@gmail.com>'
```

---

## 📄 Documentation Links

- 📚 [API Endpoint Specifications](docs/API.md)
- 🏗️ [Architecture Specifications](docs/architecture.md)
- 📋 [Product Requirements Document (PRD)](docs/PRD.md)
