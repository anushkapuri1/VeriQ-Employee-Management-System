# VeriQ — Multi-Tenant, Multi-Industry Employee Management System

## 1. Project Title
**VeriQ — Multi-Tenant Employee Management, Data Accuracy & TQM Platform**  
*"One Platform. Multiple Industries. One Standard of Data Accuracy."*

---

## 2. Project Overview
VeriQ is a multi-tenant Software-as-a-Service (SaaS) Employee Management System (EMS) engineered with a **React 18 + Vite** frontend, a modular **Python Flask REST API** backend, and a normalized **PostgreSQL** relational database. Rather than acting as a single company database or a static UI prototype, VeriQ enables independent organizations across diverse industries to register, verify email ownership, undergo platform governance approval, and operate isolated workspaces with configurable modules, Four-Eyes maker-checker approvals, an automated Data Validation Engine, Defect Management, Total Quality Management (TQM) tools, Attendance/Shifts/Leaves, and Accountant-scoped Payroll processing.

---

## 3. Problem Statement
Conventional employee management tools suffer from four recurring structural flaws:
1. **Fragmented Single-Industry Rigidity:** HR tools force software companies, retail malls, hospitals, factories, and schools into fixed templates without dynamic operational modules.
2. **Silent Data Corruption:** Employee directories accept invalid emails, malformed phone numbers, duplicate employee IDs, missing department links, and invalid joining dates, distorting payroll and headcount reports.
3. **Weak Financial & Privilege Separation:** HR managers or unprivileged administrators often receive unrestricted access to employee salaries, payslips, and banking details, while self-selected registration designations bypass backend authorization.
4. **Absence of Root-Cause Quality Workflows:** Errors are fixed ad hoc without structured Four-Eyes approval trails, audit logging, revalidation gates, or continuous improvement (PDCA/Fishbone/Pareto) tracking.

---

## 4. Objectives
- Enforce **strict multi-tenant isolation** (`company_id` scoping) so no company can inspect or mutate another organization's workforce, financial, or audit data.
- Deliver **One Universal Registration Entry Point** (`Create Your VeriQ Account`) supporting all eligible roles, custom designations, and 10 industries without privilege spoofing.
- Separate **business HR operations from sensitive financial operations** through deny-by-default RBAC (`ACCOUNTANT` role for salary/bank/payroll execution, Fernet-encrypted bank storage, masked account numbers, and explicit per-user permission grants).
- Improve **employee data accuracy** through a persistent Data Validation Engine, Defect lifecycle tracking, revalidation gates, and TQM Studio analytics computed strictly from PostgreSQL records.
- Maintain **tamper-aware audit logging** separating global platform activity from tenant-level audit trails.

---

## 5. Main Features
- **Universal Single Registration & Onboarding (`/register`):** 4-step guided registration supporting Personal Info + `libphonenumber` validation, Role & Custom Designation selection, Industry selection with dynamic suggested designations, New Company registration, or Invitation-verified organization joining.
- **Platform Super Admin Console:** Reviews registered companies (`pending_email_verification`, `pending_review`, `active`, `rejected`, `suspended`), monitors enrollment timestamps and platform activity, and enforces a Tenant Privacy Shield blocking direct employee/payroll access.
- **Role-Based Access Control & Custom Roles:** Built-in roles + company custom role builder (`roles` & `permissions`) + per-user `user_permissions` grants + admin review queue (`role_assignment_requests`) for requested or custom designations.
- **Four-Eyes Approval Center:** Maker-checker queue separating HR submission from Company Admin/Owner authorization before live records, salary revisions, or bank updates take effect.
- **Employee Lifecycle & Bulk CSV Import:** Full CRUD, soft archival (`is_archived`), offboarding settlement tracking, safe document uploads, correction requests, and validated bulk CSV import (`/api/employees/import`).
- **Validation Lab & Defect Management:** Automated validation rules checking completeness, RFC email syntax, phone formatting, duplicate employee IDs/emails, department integrity, salary bounds, and date logic, plus Record Validity Rate and Check Pass Rate tracking.
- **Payroll & Encrypted Bank Vault:** Decimal-safe (`ROUND_HALF_UP`) salary calculations, salary structures/components, multi-stage period transitions (`Draft -> Calculated -> Review -> Approved -> Processed -> Finalized`), Fernet-encrypted bank details (`employee_bank_details`), payment status confirmations, employee-isolated payslips, and sanitized CSV exports.
- **Attendance, Shifts & Leaves:** Daily check-in/check-out (including WFH), shift templates and allocations, overtime tracking, holiday calendars, leave balances, and leave approvals.
- **TQM Studio & Audit Trail:** Interactive PDCA cycles, Fishbone (6M) diagrams, database-driven Pareto analysis, improvement initiatives, company audit trail with sensitive credential redaction, and JSONL fallback health monitoring.

---

## 6. Technology Stack
- **Frontend:** React 18, Vite 5, Tailwind CSS, React Router, Axios, Recharts, Lucide Icons
- **Backend:** Python 3.14, Flask 3.0, Flask-Login, Flask-SQLAlchemy, Flask-Migrate / Alembic, Flask-CORS, `bcrypt`, `cryptography` (Fernet), `phonenumbers`
- **Database:** PostgreSQL (`psycopg2-binary` / `pg8000`)
- **Testing:** `pytest`, `pytest-flask`, live HTTP E2E integration script

---

## 7. Project Architecture
```text
veriq/
├── backend/
│   ├── app/
│   │   ├── models/          # Normalized SQLAlchemy models (company, user, financial, rbac, registration, workforce_ops, payroll, tqm, audit, validation)
│   │   ├── routes/          # Modular REST blueprints (/api/auth, /api/super-admin, /api/employees, /api/payroll, /api/roles, /api/industry, /api/workspace, /api/attendance, etc.)
│   │   ├── services/        # Business logic (registration_service, industry_engine, rbac_service, approval_service, payroll_service, validation_engine, audit_service, email_service)
│   │   └── utils/           # RBAC & suspended-tenant decorators, Fernet crypto helpers, rate limiter, CSV sanitization
│   ├── tests/               # Pytest automated test suite (isolated veriq_test DB)
│   ├── config.py            # Development / Testing / Production configuration
│   ├── sync_schema.py       # Non-destructive schema sync & catalog/RBAC seeder
│   └── run.py               # Flask entrypoint
├── frontend/
│   ├── src/
│   │   ├── components/      # Reusable UI primitives, AppLayout, collapsible Sidebar, Topbar + Global Search
│   │   ├── context/         # AuthContext (workspace & permission helpers), ThemeContext, ToastContext
│   │   ├── pages/           # RegisterUniversal, Login, SuperAdminDashboard, VeriqDashboard, Employees, Payroll, ApprovalCenter, ValidationLab, TqmStudio, AuditTrail, Reports, RolesPermissions, AttendanceLeave, WorkspaceConfig
│   │   ├── services/        # Centralized Axios API client (api.js)
│   │   └── utils/           # Validators, countries/dial codes, currency formatters
└── docs/reviews/            # Project review presentation and Excel sheets
```

---

## 8. Industry Support
VeriQ uses a shared single-codebase **Industry Configuration Engine** (`industries`, `industry_designations`, `company_industry_configs`):
- **Primary Deep Operations (`it_software` — IT & Software):** Project Teams, Team Leaders, 14 pre-seeded technical skills (Python, Java, C, C++, JavaScript, React, Node.js, SQL, PostgreSQL, AI/ML, Cloud, DevOps, Testing, UI/UX), verified certifications, work allocation, and workload snapshot metrics.
- **Configurable Industry Templates (with tailored modules, unit terminology, custom fields, and shift/leave defaults):**
  1. Shopping Mall / Retail (`retail`)
  2. Healthcare / Hospital (`healthcare` — clinical staff rosters & credentials only; excludes patient records)
  3. Hotel / Hospitality (`hospitality`)
  4. Manufacturing / Factory (`manufacturing`)
  5. Education (`education`)
  6. Banking / Finance (`banking`)
  7. Logistics / Warehouse (`logistics`)
  8. Construction (`construction`)
  9. Other (`other` — custom industry naming)

---

## 9. User Roles
| System Role | Scope & Default Access Summary |
| :--- | :--- |
| **VeriQ Super Admin** (`SUPER_ADMIN`) | Platform governance: company onboarding review, approve/reject/suspend companies, platform activity & health. **Blocked from tenant financial/employee data by Privacy Shield (`403`).** Provisioned only via CLI. |
| **Company Owner** (`COMPANY_OWNER`) | Executive workspace summary, business approvals, custom role & user governance. **No salary/bank/payroll access by default.** |
| **Company Admin** (`COMPANY_ADMIN`) | Workspace settings, departments, locations, invitations, role management, Four-Eyes approvals, audit & non-financial reports. **No salary/bank/payroll access by default** unless explicitly granted via `user_permissions`. |
| **HR Manager** (`HR_MANAGER`) | Non-financial employee CRUD (held for Four-Eyes approval), departments, attendance/leaves, teams/skills, Validation Lab, defects, TQM. **Blocked (`403`) from salaries, bank details, payroll, and financial exports.** |
| **Accountant / Finance Manager** (`ACCOUNTANT`) | Authorized financial role: salary details, Fernet-encrypted bank vault, payroll calculation/approval/finalization, payment confirmations, payslip generation, and payroll exports. |
| **Employee** (`EMPLOYEE`) | Strict self-service only: own profile, documents, attendance/leaves, correction requests, own salary, own masked bank account, and own payslips (`403` on other employees). |
| **Custom Roles** (`CUSTOM`) | Company-configured role templates (`PROJECT_MANAGER`, `STORE_MANAGER`, `NURSING_SUPERVISOR`, `DEPARTMENT_HEAD`, etc.) with granular permissions. |

---

## 10. Installation Instructions
### Prerequisites
- Python 3.11+
- Node.js 18+ and npm
- PostgreSQL 15+ running on port `5432`

```bash
git clone https://github.com/anushkapuri1/VeriQ-Employee-Management-System.git
cd VeriQ-Employee-Management-System
```

---

## 11. Environment Variable Setup
Copy `backend/.env.example` to `backend/.env` and populate placeholder values locally (never commit `.env`):
- **Core & Database:** `FLASK_ENV`, `SECRET_KEY`, `DATABASE_URL`, `TEST_DATABASE_URL`, `FRONTEND_BASE_URL`, `BACKEND_BASE_URL`
- **Encryption & Security:** `VERIQ_ENCRYPTION_KEY` (optional 32-byte URL-safe base64 Fernet key; derives from `SECRET_KEY` if unset), `WTF_CSRF_ENABLED`
- **Email / SMTP (Optional):** `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `MAIL_FROM`, `SMTP_USE_TLS` (when unconfigured, dev emails are logged transparently to `backend/instance/dev_emails.log`)
- **SMS / OTP (Optional):** `OTP_PROVIDER` (`dev_mock` by default), `OTP_API_KEY`, `OTP_API_SECRET`, `OTP_FROM_NUMBER`

---

## 12. Database Configuration
Create both the development and isolated test PostgreSQL databases (`veriq` and `veriq_test`):
```powershell
createdb -U postgres -p 5432 veriq
createdb -U postgres -p 5432 veriq_test
```
Synchronize tables, RBAC permissions, and industry catalogs non-destructively:
```powershell
cd backend
.\venv\Scripts\python.exe sync_schema.py
.\venv\Scripts\python.exe create_super_admin.py --email superadmin@veriq.platform --password "<strong-password>"
```

---

## 13. How to Run Frontend
```powershell
cd frontend
npm install
npm run dev -- --host
```
Frontend runs on `http://localhost:5173`. For a production bundle check: `npm run build`.

---

## 14. How to Run Backend
```powershell
cd backend
.\venv\Scripts\python.exe -m venv venv
.\venv\Scripts\pip.exe install -r requirements.txt
$env:DATABASE_URL="postgresql://postgres:<password>@localhost:5432/veriq"
.\venv\Scripts\python.exe run.py
```
Backend REST API runs on `http://localhost:5000/api/health`.

---

## 15. Testing Instructions
Automated pytest runs strictly against the isolated `veriq_test` database (enforced by a safety check in `backend/tests/conftest.py`):
```powershell
.\backend\venv\Scripts\pytest.exe backend\tests -v
```
All **24 tests** pass across authentication, universal registration security, strict financial RBAC & Fernet bank encryption, suspended-company locks, bulk CSV import, multi-industry workflows, decimal payroll, Validation Lab, TQM, audit redaction, and tenant isolation.

To run the live HTTP multi-tenant & Accountant E2E check against a running backend (`http://localhost:5000`):
```powershell
.\backend\venv\Scripts\python.exe backend\test_e2e_approval_and_superadmin.py
```

---

## 16. Current Development Status
- **Completed & Verified:** Multi-tenant PostgreSQL schema, Universal Single Registration, 10-industry dynamic configuration engine (with deep IT Teams/Skills/Work module), granular RBAC + Accountant + Custom Roles, Four-Eyes Approval Center, Fernet-encrypted Employee Bank Vault, Bulk CSV Import, Validation Lab + Defect Revalidation, Decimal Payroll + Payslips + Payment status confirmations, Attendance/Shifts/Leaves, TQM Studio, Audit Trail + fallback health, Reports, and Light/Dark UI themes.
- **Incomplete / Partial Items:**
  - Binary PDF payslip renderer (ReportLab/WeasyPrint) is not implemented; payslips render via structured JSON/browser view.
  - Native binary `.xlsx` file ingestion is not implemented (bulk import handles CSV uploads and JSON batches).
  - Rate limiting and email/OTP dispatch run in-process / synchronously without a Redis/Celery worker pool.
  - Automated headless browser (Playwright) E2E UI tests have not yet been added.

---

## 17. Future Scope
- Automated Playwright browser E2E regression suite covering desktop and mobile viewports.
- Binary PDF payslip generation and Excel `.xlsx` import/export parity.
- Redis-backed distributed rate limiting and asynchronous Celery worker queues for SMTP/SMS notifications.
- Formal Alembic revision scripts replacing runtime schema sync scripts for zero-downtime production rollouts.
