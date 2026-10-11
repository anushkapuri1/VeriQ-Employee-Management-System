<div align="center">

# VeriQ
### The Science of Data Accuracy
*Full-Stack Employee Management and Total Quality Management (TQM) System*

[![Python](https://img.shields.io/badge/Python-3.14-24152F?logo=python&logoColor=D7FF64)](https://python.org)
[![Flask](https://img.shields.io/badge/Flask-3.0.3-24152F?logo=flask&logoColor=D7FF64)](https://flask.palletsprojects.com)
[![React](https://img.shields.io/badge/React-18.3.1-24152F?logo=react&logoColor=58D6C5)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-5.4-24152F?logo=vite&logoColor=B9A3FF)](https://vitejs.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-24152F?logo=tailwindcss&logoColor=58D6C5)](https://tailwindcss.com)
[![SQLite](https://img.shields.io/badge/SQLite-3-24152F?logo=sqlite&logoColor=D7FF64)](https://sqlite.org)
[![Pytest](https://img.shields.io/badge/Pytest-23%20Passed-24152F?logo=pytest&logoColor=D7FF64)](https://pytest.org)

</div>

---

## 📌 Project Overview

**VeriQ** ("The Science of Data Accuracy") is a full-stack academic capstone web application engineered for the topic:

> *"Employee Management System — Improving Data Accuracy Using Total Quality Management Techniques."*

Rather than serving as a generic administrative dashboard or prototype, VeriQ applies formal quality engineering methodologies (Shewhart/Deming PDCA Cycle, Ishikawa Root Cause Analysis, and Pareto 80/20 Defect Prioritization) to workforce data governance. It pairs a **Python Flask + SQLAlchemy** backend with an editorial-inspired **React 18 + Vite + Tailwind CSS** frontend.

---

## 🎨 Unique Visual Identity & Palette

VeriQ is designed following an **"Editorial Dashboard meets Modern Data Intelligence Platform"** aesthetic:

| Color Name | Hex Code | Primary Usage |
|------------|----------|---------------|
| **Warm Ivory** | `#F8F5ED` | Primary light canvas background |
| **Deep Plum** | `#24152F` | Sidebar navigation, featured dark panels |
| **Electric Lime** | `#D7FF64` | Primary call-to-actions, vital indicators |
| **Vivid Coral** | `#FF735C` | Anomaly warnings, invalid field states |
| **Lavender** | `#B9A3FF` | Analytical charts, TQM distributions |
| **Teal** | `#58D6C5` | Certified valid records, successful audits |
| **Charcoal** | `#29272D` | High-contrast typography |
| **Muted Grey** | `#817C85` | Subtitles, borders, monospaced metadata |

---

## 📐 System Architecture

```mermaid
flowchart LR
    subgraph Frontend["React 18 Frontend (:5173)"]
        UI[Editorial UI Components]
        Context[Auth & Theme Context]
        Router[React Router v6]
        Recharts[Recharts Visualizations]
    end

    subgraph Backend["Flask REST API (:5000)"]
        Routes[API Blueprint Routes]
        Services[TQM & Validation Engine]
        Auth[Flask-Login Session Auth]
        ORM[SQLAlchemy Models]
    end

    subgraph Storage["Persistent Store"]
        SQLite[(SQLite veriq.db)]
    end

    UI --> Context --> Router
    Router --> Recharts
    Router -->|Proxy /api/*| Routes
    Routes --> Services --> ORM
    Routes --> Auth --> ORM
    ORM --> SQLite
```

---

## 📊 Transparent Data Quality Formulas

Every metric displayed in VeriQ is calculated mathematically from persistent database records:

$$\text{Overall Score} = (\text{Completeness} \times 0.35) + (\text{Validity} \times 0.30) + (\text{Uniqueness} \times 0.20) + (\text{Consistency} \times 0.15)$$

1. **Completeness ($35\%$)**:
   $$\text{Completeness \%} = \frac{\text{Populated Mandatory Fields}}{\text{Total Records} \times 8} \times 100$$
2. **Validity ($30\%$)**:
   $$\text{Validity \%} = \frac{\text{Records Passing Format & Range Constraints}}{\text{Total Records}} \times 100$$
   *(Email RFC-5322 regex, 7–15 digit phone bounds, salary $> 0$, joining date $\le$ today)*
3. **Uniqueness ($20\%$)**:
   $$\text{Uniqueness \%} = \frac{\text{Distinct Email Identifiers}}{\text{Total Records}} \times 100$$
4. **Consistency ($15\%$)**:
   $$\text{Consistency \%} = \frac{\text{Records with Valid Active Department FK}}{\text{Total Records}} \times 100$$

---

## 🚀 Getting Started & Installation

### Prerequisites
- **Node.js**: v18+ (tested on v24.18)
- **Python**: v3.11+ (tested on v3.14.6)
- **npm**: v9+ (tested on v11.16)

### 1. Backend Setup & Startup

```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# Linux/macOS:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Initialize database & seed 15 fictional demo employees
python seed_data.py --reset

# Run backend development server (starts on http://localhost:5000)
python run.py
```

### 2. Frontend Setup & Startup

```bash
cd frontend

# Install packages (already installed in workspace)
npm install

# Start Vite development server (starts on http://localhost:5173)
npm run dev

# Or build for production
npm run build
```

---

## 🔑 Demo Credentials

| Role | Email | Password | Access Level |
|------|-------|----------|--------------|
| **Chief Quality Officer** | `admin@veriq.demo` | `Admin@123` | Full Administrative & TQM Control |

---

## 🧪 Automated Testing Suite

VeriQ includes an automated **Pytest** suite covering 23 unit and integration test cases across authentication, employee CRUD, boundary validation, and TQM Pareto distributions:

```bash
cd backend
.\venv\Scripts\pytest -v
```

### Test Coverage Highlights:
- `test_unauthorized_access_protected_endpoint`: Verifies HTTP 401 on unauthenticated access
- `test_login_success`: Validates session cookie issuance and credential checks
- `test_duplicate_email_rejection`: Prevents duplicate email collision (HTTP 422)
- `test_negative_salary_rejection`: Enforces positive remuneration boundaries
- `test_future_joining_date_rejection`: Prevents anomalous future joining dates
- `test_audit_log_generated_on_create`: Verifies transaction-bound audit logging
- `test_csv_export` & `test_csv_import_with_validation`: Tests CSV formula injection protection
- `test_tqm_pareto_distribution`: Verifies cumulative 80/20 curve calculations

---

## 📁 Project Directory Structure

```
veriq/
├── backend/
│   ├── app/
│   │   ├── models/          # User, Department, Employee, AuditLog, DataQuality
│   │   ├── routes/          # Auth, Employees, Quality, TQM, Validation, Reports, Settings
│   │   ├── services/        # Validation engine, Quality calculations, Audit logger
│   │   ├── utils/           # CSV helper with formula injection prevention
│   │   └── __init__.py      # Flask app factory, CORS, and login manager
│   ├── tests/               # 23 automated Pytest cases
│   ├── config.py            # Development, Testing, and Production environments
│   ├── requirements.txt     # Locked backend dependencies
│   ├── run.py               # WSGI server entry point
│   ├── seed_data.py         # 15 fictional employees & targets seed script
│   └── .env.example         # Template for environment secrets
├── frontend/
│   ├── src/
│   │   ├── components/ui/   # Button, Input, Modal, Badge, Card, Pagination, EmptyState
│   │   ├── context/         # AuthContext, ThemeContext, ToastContext
│   │   ├── layouts/         # Shared AppLayout with collapsible Deep Plum sidebar
│   │   ├── pages/           # Login, Dashboard, Employees, Quality, ValidationLab, TQMStudio, AuditTrail, Reports, Settings
│   │   ├── services/        # Axios API client layer
│   │   ├── App.jsx          # Protected routing setup
│   │   ├── index.css        # Warm Ivory design tokens and Tailwind utilities
│   │   └── main.jsx         # React DOM entry point
│   ├── tailwind.config.js   # VeriQ custom color palette and font definitions
│   └── vite.config.js       # Vite proxy to Flask (:5000)
├── docs/
│   ├── project-report.md    # Formal TQM academic project report
│   ├── presentation-outline.md # 8-10 slide conference/viva presentation
│   └── testing-checklist.md # Comprehensive manual testing checklist
└── README.md                # Comprehensive documentation
```

---

## 🎓 Academic Viva Questions & Answers

### Q1: What makes VeriQ a TQM system rather than a generic CRUD dashboard?
**A:** Traditional CRUD systems only store and retrieve data. VeriQ incorporates Deming's **Plan-Do-Check-Act (PDCA)** methodology:
1. **Plan:** Establishes organizational Quality Targets in database settings.
2. **Do:** Applies strict client-side masks and server-side validation models upon ingestion.
3. **Check:** Automatically runs quality scans calculating Completeness, Validity, Uniqueness, and Consistency, visualizing anomalies via Pareto charts.
4. **Act:** Facilitates defect remediation workflows and logs immutable audit trails to prevent recurring errors.

### Q2: How does VeriQ prevent formula injection in CSV operations?
**A:** When exporting or importing CSV files, any field beginning with spreadsheet formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`) is automatically sanitized by prefixing an apostrophe (`'`), neutralizing executable Excel/Calc macros while preserving the raw text.

### Q3: How are the Data Quality Scores calculated?
**A:** Rather than using static mock numbers, the backend executes relational queries evaluating all mandatory fields across all records:
- $\text{Completeness} = \frac{\text{Populated Fields}}{\text{Total Examined}} \times 100$
- $\text{Validity} = \frac{\text{Records passing RFC regex, phone length, positive salary, past dates}}{\text{Total Records}} \times 100$
- Composite Index: $(\text{Completeness} \times 0.35) + (\text{Validity} \times 0.30) + (\text{Uniqueness} \times 0.20) + (\text{Consistency} \times 0.15)$.

---

## 🗺️ 30-Commit Development Roadmap

| # | Commit Message | Scope |
|---|----------------|-------|
| 1 | `feat: initialize repository and project structure` | Scaffolding |
| 2 | `feat(config): configure environment variables and application settings` | Backend Configuration |
| 3 | `feat(backend): configure Flask factory and extensions initialization` | App Factory & CORS |
| 4 | `feat(models): implement User and Department database models` | Relational Models |
| 5 | `feat(models): implement Employee and AuditLog database models` | Employee & Audit Schema |
| 6 | `feat(models): implement DataQuality and ValidationEvent models` | Quality Models |
| 7 | `feat(services): implement multi-layer validation engine with format rules` | Validation Service |
| 8 | `feat(services): implement immutable audit logging service` | Audit Service |
| 9 | `feat(services): implement 4-pillar data quality scoring and scanner` | Quality Service |
| 10 | `feat(utils): implement CSV helper with formula injection prevention` | Security & CSV Parser |
| 11 | `feat(auth): implement session-based authentication routes` | Auth Endpoints |
| 12 | `feat(departments): implement department management REST endpoints` | Department API |
| 13 | `feat(employees): implement employee CRUD, search, filter, and pagination` | Employee REST API |
| 14 | `feat(quality): implement data quality scores, scanning, and issue resolution` | Quality Center API |
| 15 | `feat(validation): implement Validation Lab dry-run and statistics endpoints` | Validation Lab API |
| 16 | `feat(tqm): implement TQM Pareto defect analysis and PDCA endpoints` | TQM Studio API |
| 17 | `feat(audit): implement searchable and filterable audit trail routes` | Audit Trail API |
| 18 | `feat(reports): implement executive summary and workforce distribution reports` | Reports API |
| 19 | `feat(settings): implement system settings and quality target persistence` | Settings API |
| 20 | `feat(seed): create demo seed script with fictional staff and quality targets` | Demo Database Seed |
| 21 | `test(backend): create comprehensive pytest suite for auth, CRUD, and quality` | Automated Pytest Suite |
| 22 | `feat(frontend): setup Vite, Tailwind design tokens, and VeriQ palette` | Design System Tokens |
| 23 | `feat(api): create central axios API client service` | API Service Layer |
| 24 | `feat(context): create Auth, Theme, and Toast state providers` | React Contexts |
| 25 | `feat(ui): build reusable Button, Input, Badge, Card, Modal, and Pagination` | UI Component Library |
| 26 | `feat(layout): implement AppLayout with collapsible sidebar and breadcrumbs` | Shared Layout |
| 27 | `feat(views): implement Login, Dashboard, and Employees management views` | Core Views |
| 28 | `feat(views): implement DataQuality Center and Validation Lab interactive pages` | Quality & Lab Views |
| 29 | `feat(views): implement TQM Studio, AuditTrail, Reports, and Settings pages` | TQM, Audit, Reports Views |
| 30 | `docs: complete institutional project report, presentation outline, checklist, and README` | Final Documentation |
