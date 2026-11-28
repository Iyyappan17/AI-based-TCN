# 🛡️ AI-Based Secure SCADA Smart Water System
## Advanced D3 Cyber Defense (Detection, Deception, Defense)

A production-ready, industrial-grade web application that simulates a real SCADA water treatment plant with advanced AI-based cyber defense.

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** v18+ 
- **MongoDB** running locally or MongoDB Atlas

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
# Edit .env file with your MongoDB connection string

# 3. Seed the database (creates default users)
npm run seed

# 4. Start the server
npm start
```

### Access the System

| Portal | URL | Credentials |
|--------|-----|-------------|
| 🏠 Home | http://localhost:3000 | — |
| 🔐 Admin | http://localhost:3000/pages/admin-login.html | admin / admin123 |
| ⚙️ Operator | http://localhost:3000/pages/operator-login.html | operator / oper123 |
| 🕵️ Hacker (Hidden) | http://localhost:3000/pages/hacker-login.html | hacker / ScadaHack2026! |

---

## 🏗️ Architecture

```
┌─────────────┐    Socket.io    ┌──────────────┐
│   Frontend   │ ◄─────────────► │   Backend    │
│  (HTML/JS)   │    REST API    │  (Express)    │
└─────────────┘                 └──────┬───────┘
                                       │
                              ┌────────┴────────┐
                              │                 │
                        ┌─────┴─────┐   ┌──────┴──────┐
                        │  MongoDB   │   │  AI Engine   │
                        │  Database  │   │  (TCN-like)  │
                        └───────────┘   └─────────────┘
```

## 🛡️ D3 Defense Strategy

### 🔍 Detection
- Rule-based anomaly detection (out-of-range values)
- Pattern-based detection (rapid edits, bulk changes)
- TCN-like sliding window analysis (statistical anomalies, z-score)

### 🎭 Deception
- Fake SCADA dashboard (identical UI)
- Fake controls (no backend impact)
- Silent hacker activity logging
- Hacker sees ZERO alerts/warnings

### 🛡️ Defense
- Automatic system lockdown
- Safe mode activation (manual or AI auto)
- 30-second admin response countdown
- AI auto-takes-over on timeout

---

## 📁 Project Structure

```
├── server.js                    # Main entry point
├── package.json
├── .env                         # Environment config
├── backend/
│   ├── models/
│   │   ├── User.js              # User schema (admin/operator/hacker)
│   │   ├── Log.js               # Activity log schema
│   │   └── ScadaData.js         # SCADA readings schema
│   ├── middleware/
│   │   └── auth.js              # JWT + RBAC middleware
│   ├── routes/
│   │   ├── authRoutes.js        # Login endpoints
│   │   ├── scadaRoutes.js       # SCADA data CRUD
│   │   ├── alertRoutes.js       # Alert management
│   │   ├── logRoutes.js         # Log management
│   │   └── decoyRoutes.js       # Decoy system
│   ├── controllers/
│   │   ├── authController.js    # Auth logic
│   │   ├── scadaController.js   # SCADA logic
│   │   └── logController.js     # Log + PDF export
│   ├── services/
│   │   ├── socketService.js     # Socket.io real-time
│   │   ├── aiEngine.js          # AI anomaly detection
│   │   ├── defenseService.js    # D3 defense control
│   │   ├── decoyService.js      # Fake SCADA generator
│   │   └── alertService.js      # Alert + countdown
│   └── seed.js                  # Database seeder
└── frontend/
    ├── index.html               # Landing page
    ├── css/main.css             # Industrial dark theme
    ├── pages/
    │   ├── admin-login.html
    │   ├── operator-login.html
    │   ├── hacker-login.html    # Hidden
    │   ├── admin-dashboard.html
    │   ├── operator-dashboard.html
    │   └── decoy-dashboard.html
    └── js/
        ├── auth.js              # Authentication
        ├── charts.js            # Chart.js config
        ├── alerts.js            # Alert system (siren + flash)
        ├── admin-dashboard.js
        ├── operator-dashboard.js
        └── decoy-dashboard.js
```

## 🔐 Security Features

- JWT Authentication with expiry
- Role-Based Access Control (RBAC)
- Rate Limiting (brute-force protection)
- Input Validation
- Helmet.js security headers
- Password hashing (bcrypt, 12 rounds)
- Activity logging for all actions

---

## 📊 API Endpoints

### Auth
- `POST /api/auth/admin-login`
- `POST /api/auth/operator-login`
- `POST /api/auth/hacker-login`

### SCADA
- `GET /api/scada/data`
- `PUT /api/scada/update`
- `POST /api/scada/reset`

### Alerts
- `GET /api/alerts/active`
- `POST /api/alerts/acknowledge`
- `POST /api/alerts/safe-mode`

### Logs
- `GET /api/logs`
- `DELETE /api/logs/clear`
- `GET /api/logs/export/pdf`
