# VeriQ — Accurate Data. Smarter Decisions.

> **Enterprise SaaS Platform Focused on Workforce Data Accuracy, Total Quality Management (TQM), and Governed Payroll Operations.**

---

## 1. Architectural Highlights

* **Primary Database Engine:** PostgreSQL 16 with fully normalized relational schema, foreign keys, unique constraints, and ACID transactions.
* **Backend Architecture:** Flask REST API (Python 3.14) with SQLAlchemy 2.0 ORM, Alembic migrations, Pytest automated testing suite.
* **Frontend Architecture:** React 18, TypeScript, Vite, React Router, Tailwind CSS, Recharts for analytics, Lucide icons.
* **Design System:** Powder Blue + Teal palette supporting Light Mode (`#F5F9FF`, `#EAF3FF`, `#356AE6`, `#138A83`), Dark Mode (`#101522`, `#171F30`, `#7AA2FF`, `#55C7BA`), and System preference persistence.
* **Multi-Tenant Security:** Strict isolation by `company_id` enforced on every SQL query and sensitive API endpoint. Zero cross-tenant data leakage.
* **Truthful Operations:** No fabricated analytics, placeholder buttons, or hardcoded charts. Every metric is computed dynamically from real database records.

---

## 2. Four Application Roles & Permission Matrix

VeriQ implements four backend-enforced roles with strict multi-tenant isolation:

| Capability | Platform Super Admin | Company Admin | HR Manager | Employee |
| :--- | :---: | :---: | :---: | :---: |
| **Monitor Company Registration Date/Time & Approve Tenants** | ✅ | ❌ | ❌ | ❌ |
| **Platform Activity & System Health (Tenant Privacy Shield)** | ✅ | ❌ | ❌ | ❌ |
| **Manage Company Settings & Workspace Profile** | ❌ | ✅ | ❌ | ❌ |
| **Invite HR Managers & Employees (32-Char Tokens)** | ❌ | ✅ | ✅ (Employees) | ❌ |
| **Department & Division Hierarchy Management** | ❌ | ✅ | ✅ | ❌ |
| **Approval Center (Four-Eyes Maker-Checker & Diff Viewer)** | ❌ | ✅ (Approve/Reject) | 📝 (Submit) | ❌ |
| **Manage Employee Records & Directory** | ❌ (Privacy) | ✅ | 📝 (Governed) | ❌ |
| **Execute Validation Lab (15 Rules)** | ❌ | ✅ | ✅ | ❌ |
| **Defect Triage & Root Cause Correction** | ❌ | ✅ | ✅ | ❌ |
| **Review & Approve Correction Requests** | ❌ | ✅ | ✅ | ❌ |
| **Run Decimal-Safe Payroll Calculations** | ❌ (Privacy) | ✅ | ✅ | ❌ |
| **Approve & Finalize Payroll Cycles** | ❌ (Privacy) | ✅ | ❌ | ❌ |
| **Record Payment Transactions (ACH/Wire)** | ❌ | ✅ | ✅ | ❌ |
| **TQM Studio (PDCA, Fishbone, Pareto 80/20)** | ❌ | ✅ | ✅ | ❌ |
| **View Company Audit Trail & System Health Monitor** | ❌ | ✅ | ✅ (Company events) | ❌ |
| **View Personal Profile & Quality Score** | ❌ | ✅ | ✅ | ✅ |
| **Submit Profile Correction Requests** | ❌ | ❌ | ❌ | ✅ |
| **Access Personal Payslips & Payment Status** | ❌ (Privacy) | ❌ | ❌ | ✅ (Strictly Own) |

---

## 3. Core Functional Modules

### A. Validation Lab (15 PostgreSQL Rules)
Executes 15 comprehensive data quality rules against live workforce records:
1. `NAME_NOT_EMPTY`: Mandatory first & last name.
2. `NAME_VALID`: RFC-compliant alphabetic name characters.
3. `EMAIL_NOT_EMPTY`: Mandatory email.
4. `EMAIL_RFC5322`: RFC-5322 syntax validation.
5. `EMAIL_UNIQUE`: Company-scoped unique email check.
6. `EMAIL_VERIF`: Verification check for active user accounts.
7. `PHONE_NOT_EMPTY`: Mandatory phone.
8. `PHONE_VALID`: Google libphonenumber country-aware format validation.
9. `PHONE_E164`: E.164 normalization compliance.
10. `SALARY_NOT_EMPTY`: Mandatory base compensation.
11. `SALARY_VALID`: Non-negative decimal validation.
12. `SALARY_BOUNDS`: Sensible compensation bounds ($12,000 to $1,000,000/yr).
13. `JOIN_DATE_NOT_EMPTY`: Mandatory employment start date.
14. `JOIN_DATE_PAST`: Prevents invalid future start dates.
15. `DEPT_EXISTS`: Referential foreign key integrity check.

**Authoritative Metrics:**
* $\text{Record Validity Rate} = \frac{\text{Fully Valid Records}}{\text{Total Evaluated Records}} \times 100\%$
* $\text{Check Pass Rate} = \frac{\text{Passed Checks}}{\text{Total Checks Evaluated}} \times 100\%$

### B. Defect Management & Revalidation
* Automated defect recording upon validation failures with severity (`critical`, `high`, `medium`, `low`) and category (`completeness`, `validity`, `uniqueness`, `consistency`, `conformance`, `logical bounds`).
* One-click revalidation workflow: when an employee record is corrected, re-running validation automatically marks defects resolved and updates the audit trail.

### C. Decimal-Safe Enterprise Payroll
* Python `Decimal` fixed-point arithmetic (`ROUND_HALF_UP`) preventing floating-point rounding errors.
* Multi-currency support (USD, INR, GBP, EUR) without mixed conversions.
* Governed 5-stage lifecycle state machine:
  $$\text{Draft} \longrightarrow \text{Calculated} \longrightarrow \text{Review} \longrightarrow \text{Approved (Admin)} \longrightarrow \text{Finalized (Admin)}$$
* Payslip generation upon finalization with employee-level isolation (`/api/payroll/payslips`).
* Payment status tracking (`unpaid`, `pending`, `paid`, `failed`) with transaction references.

### D. TQM Studio (Total Quality Management)
* **Shewhart/Deming PDCA Cycles:** Track quality initiatives through Plan, Do, Check, and Act phases with quantitative target metrics.
* **Ishikawa (Fishbone) 6Ms Diagram:** Root-cause analysis across People, Process, Technology, Data Entry, Policies, and Environment.
* **Pareto 80/20 Analysis:** Dynamically calculates defect frequencies and identifies the "vital few" root causes from actual PostgreSQL defects.
* **Continuous Improvement Initiatives:** Action items, assigned owners, and deadline milestones.

### E. Resilient Audit Trail
* Database transaction logging for all identity, workforce, payroll, and configuration mutations.
* Sensitive data redaction (passwords, tokens, OTPs never stored in logs).
* **Durable JSONL Outbox Fallback:** If the primary database experiences connection issues, audit events divert to a local protected JSONL file (`instance/audit_fallback.jsonl`).
* Subsystem Health Monitoring (`HEALTHY`, `DEGRADED`, `FAILING`) exposed to Company Admins.
* Administrative recovery replay endpoint (`POST /api/audit/replay`) restoring buffered events once database connectivity is re-established.

---

## 4. Setup & Installation Guide

### Prerequisites
* Windows 10/11, macOS, or Linux
* Python 3.11+
* Node.js 18+ and npm
* PostgreSQL 15+ (Portable PostgreSQL 16 is bundled in `scratch/pgsql_extracted`)

### A. PostgreSQL Database Setup
If using the portable PostgreSQL server in user space:
```powershell
# Start PostgreSQL daemon
& "C:\Users\ANUSHKA GOSWAMI\.gemini\antigravity\scratch\pgsql_extracted\pgsql\bin\postgres.exe" -D "C:\Users\ANUSHKA GOSWAMI\.gemini\antigravity\scratch\pgsql_data"
```
Ensure databases `veriq` and `veriq_test` exist:
```powershell
& "C:\Users\ANUSHKA GOSWAMI\.gemini\antigravity\scratch\pgsql_extracted\pgsql\bin\createdb.exe" -U postgres -p 5432 veriq
& "C:\Users\ANUSHKA GOSWAMI\.gemini\antigravity\scratch\pgsql_extracted\pgsql\bin\createdb.exe" -U postgres -p 5432 veriq_test
```

### B. Backend Setup
```powershell
cd veriq\backend

# Activate virtual environment
.\venv\Scripts\Activate.ps1

# Install dependencies
pip install -r requirements.txt

# Initialize database schema and 15 validation rules
python run.py init-db

# Run backend development server (Port 5000)
python run.py
```

### C. Frontend Setup
```powershell
cd veriq\frontend

# Install dependencies
npm install

# Run Vite development server (Port 5173)
npm run dev

# Or build for production
npm run build
```

### D. Running Tests
```powershell
# Run backend pytest suite (16 test cases, 100% pass)
pytest backend/tests -v

# Run live end-to-end multi-tenant lifecycle integration test
python scratch/test_live_e2e.py
```

---

## 5. Security & Verification Transparency

* **Email Verification:** Truthful SMTP service. In development/testing environments without SMTP credentials, raw verification tokens are logged safely to the server console for transparency without failing or fabricating deliveries.
* **Phone & SMS OTP:** Integrates Google's `phonenumbers` library for country code validation and E.164 normalization. OTP operations transparently inform users whether external SMS gateways are active or operating in development mock mode.
* **CSV Formula Injection:** All tabular data exports sanitize cells beginning with `=`, `+`, `-`, or `@` to neutralize DDE formula execution in spreadsheet applications.

---

## 6. Directory Structure

```
veriq/
├── backend/
│   ├── app/
│   │   ├── models/            # 30 SQLAlchemy models (Company, User, Employee, Payroll, TQM, etc.)
│   │   ├── routes/            # REST API blueprints (auth, employees, departments, payroll, etc.)
│   │   ├── services/          # Audit, Email, Phone, Validation Engine, Payroll services
│   │   └── utils/             # RBAC decorators, CSV sanitization, phone normalizers
│   ├── migrations/            # Alembic database migrations
│   ├── tests/                 # Pytest test suite (16 tests)
│   ├── config.py              # PostgreSQL database & security configuration
│   └── run.py                 # Application entrypoint & CLI commands
├── frontend/
│   ├── src/
│   │   ├── components/        # Powder Blue / Teal UI design system & navigation
│   │   ├── context/           # AuthContext (4 roles), ThemeContext, ToastContext
│   │   ├── layouts/           # AppLayout, Sidebar, Topbar
│   │   ├── pages/             # Dashboard, SuperAdmin, ApprovalCenter, Employees, Payroll, TQM, etc.
│   │   ├── services/          # Unified Axios API clients
│   │   └── utils/             # Country metadata, libphonenumber, currency formatters
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
├── docs/
│   └── reviews/               # Reviews 1–4 PPTX, Stakeholder Excel, FMEA (RPN) Excel, HOQ Excel
└── README.md
```
