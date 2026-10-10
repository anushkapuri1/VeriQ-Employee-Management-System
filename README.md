<div align="center">

# VeriQ
### Intelligent Employee Management & Data Quality System

*A Total Quality Management (TQM) demonstration project*

[![Python](https://img.shields.io/badge/Python-3.14-blue?logo=python)](https://python.org)
[![Flask](https://img.shields.io/badge/Flask-3.x-black?logo=flask)](https://flask.palletsprojects.com)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite)](https://vitejs.dev)
[![SQLite](https://img.shields.io/badge/SQLite-3-003B57?logo=sqlite)](https://sqlite.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-38BDF8?logo=tailwindcss)](https://tailwindcss.com)

</div>

---

## 📌 Project Introduction

**VeriQ** is a production-style Employee Management & Data Quality System that demonstrates how Total Quality Management (TQM) principles can improve data accuracy in HR systems. It features real-time data quality scoring, validation enforcement, audit logging, and continuous improvement analytics.

---

## ❗ Problem Statement

Organizations frequently suffer from:
- Incomplete employee records (missing phone, department, salary)
- Invalid data formats (wrong email, phone number)
- Duplicate employee records causing payroll errors
- No visibility into data quality trends over time
- Lack of systematic root cause analysis for data problems

VeriQ solves these problems by enforcing validation at every entry point, calculating transparent quality scores, and providing TQM-based analysis tools.

---

## 🎯 Objectives

1. Build a complete, production-quality Employee Management System
2. Implement multi-layer data validation (client + server + database)
3. Calculate real-time Data Quality Score (DQS) using transparent formulas
4. Provide TQM tools: PDCA cycle, Root Cause Analysis, Pareto Analysis
5. Maintain an append-only audit trail for all data changes
6. Generate actionable reports for management decision-making

---

## ✨ Features

| Module | Features |
|--------|----------|
| **Employee Management** | CRUD, search, filter, sort, pagination, CSV import/export |
| **Data Quality Center** | DQS score, completeness/validity/uniqueness/consistency metrics |
| **Validation Lab** | Interactive validation testing with prevented-attempt counter |
| **TQM Center** | PDCA cycle, Root Cause Analysis, Pareto chart, improvement tracking |
| **Audit Logs** | Append-only change history with before/after values |
| **Reports** | 5 report types with CSV export and print formatting |
| **Dashboard** | Live metrics, Recharts visualizations, activity feed |
| **Authentication** | Secure login, role-based access, CSRF protection |
| **Theme** | Light/Dark mode with persistent preference |

---

## 🛠 Technology Stack

### Frontend
- React 18 + Vite 5
- Tailwind CSS 3
- React Router 6
- Recharts (data visualization)
- Lucide React (icons)
- Axios (HTTP client)

### Backend
- Python 3.14 / Flask 3.x
- Flask-SQLAlchemy (ORM)
- Flask-Migrate (database migrations)
- Flask-Login (authentication)
- Flask-WTF (CSRF protection)
- Flask-CORS (cross-origin requests)

### Database
- SQLite (development)
- Designed to migrate to PostgreSQL (production)

### Testing
- Pytest + pytest-flask (backend)
- Manual testing checklist (frontend)

---

## 📁 Folder Structure

```
veriq/
├── frontend/
│   ├── src/
│   │   ├── components/      # Reusable UI components
│   │   │   ├── ui/          # Base components (Button, Card, Modal, etc.)
│   │   │   └── charts/      # Chart wrappers
│   │   ├── pages/           # Route-level page components
│   │   ├── layouts/         # AppLayout, AuthLayout
│   │   ├── hooks/           # Custom React hooks
│   │   ├── services/        # Axios API service modules
│   │   ├── context/         # AuthContext, ThemeContext
│   │   ├── utils/           # Validation helpers, formatters
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   ├── vite.config.js
│   └── tailwind.config.js
│
├── backend/
│   ├── app/
│   │   ├── models/          # SQLAlchemy models
│   │   ├── routes/          # Flask Blueprint routes
│   │   ├── services/        # Business logic services
│   │   ├── utils/           # Validators, helpers
│   │   └── __init__.py      # Flask app factory
│   ├── tests/               # Pytest test suite
│   ├── migrations/          # Flask-Migrate migration files
│   ├── config.py            # App configuration classes
│   ├── run.py               # Entry point
│   ├── seed.py              # Sample data loader
│   ├── requirements.txt
│   └── .env.example
│
├── docs/
│   ├── project-report.md
│   ├── presentation-outline.md
│   └── testing-checklist.md
│
├── .gitignore
└── README.md
```

---

## 🚀 Installation & Setup

### Prerequisites
- Python 3.10+ (tested on 3.14)
- Node.js 18+ (tested on 24)
- Git

### 1. Clone the Repository

```bash
git clone <your-repo-url>
cd veriq
```

### 2. Backend Setup

```bash
cd backend

# Create and activate virtual environment
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # macOS/Linux

# Install dependencies
pip install -r requirements.txt

# Copy environment template
copy .env.example .env
# Edit .env and set SECRET_KEY to a random string

# Initialize the database
flask db init
flask db migrate -m "Initial migration"
flask db upgrade

# Load sample data (development only)
python seed.py

# Start the backend
python run.py
```

Backend runs at: http://localhost:5000

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start the development server
npm run dev
```

Frontend runs at: http://localhost:5173

---

## 🔑 Demo Credentials

> ⚠️ **LOCAL DEVELOPMENT ONLY** — Change these before any deployment.

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@veriq.local | Admin@123 |
| Viewer | viewer@veriq.local | Viewer@123 |

---

## 🧪 Running Tests

```bash
cd backend

# Activate venv first
venv\Scripts\activate

# Run all tests
pytest tests/ -v

# Run with coverage
pytest tests/ -v --cov=app --cov-report=term-missing
```

---

## 🗄️ Database Reset (Development Only)

```bash
cd backend
venv\Scripts\activate

# Reset database and reload sample data
python seed.py --reset
```

---

## 📊 Data Quality Score Formula

```
DQS = (Completeness × 0.30) + (Validity × 0.30)
    + (Uniqueness × 0.20) + (Consistency × 0.20)

Completeness = populated required fields / (total employees × 8) × 100
Validity     = records passing all format checks / total records × 100
Uniqueness   = (1 − duplicate ratio) × 100
Consistency  = records with matching dept-designation / total × 100
```

---

## 📋 Git Workflow

This project uses 30 meaningful commits. See [docs/testing-checklist.md](docs/testing-checklist.md) for the complete milestone list.

```bash
# Check commit history
git log --oneline

# Each commit follows the format:
# feat: <description>   — new feature
# fix: <description>    — bug fix
# test: <description>   — test addition
# docs: <description>   — documentation
# refactor: <description> — code improvement
```

---

## ⚠️ Known Limitations

- SQLite does not enforce CHECK constraints in all versions; salary > 0 is enforced at the application layer
- CSV import is limited to 500 rows per upload to prevent timeout
- No real-time WebSocket updates; dashboard refreshes on page load
- No email notification system (out of scope for this version)

---

## 📄 License

This is an academic project for demonstration purposes.

---

<div align="center">
Built with ❤️ as a TQM demonstration project
</div>
