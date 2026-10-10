# VeriQ — Presentation Outline (8–10 Slides)

---

## Slide 1: Title Slide
**VeriQ — Intelligent Employee Management & Data Quality System**

- Subtitle: *Applying Total Quality Management to HR Data*
- Your Name | College Name | Date
- Course: Total Quality Management

---

## Slide 2: Problem Statement

**Why Data Quality Matters**

- 📊 Organizations lose up to 25% productivity due to bad data (IBM, 2016)
- Common HR data problems:
  - Incomplete records (missing salary, phone, department)
  - Invalid formats (wrong email/phone)
  - Duplicate employee entries
  - No systematic correction process

**Visual**: Iceberg diagram — visible errors vs. hidden impact

---

## Slide 3: Proposed Solution — VeriQ

**What VeriQ Does**
- Multi-layer validation (client → server → database)
- Real-time Data Quality Score (DQS)
- TQM-based analysis tools
- Full audit trail

**System Architecture Diagram** (React → Flask → SQLite)

---

## Slide 4: Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React + Vite + Tailwind CSS |
| Backend | Python Flask |
| Database | SQLite → PostgreSQL ready |
| Charts | Recharts |
| Auth | Flask-Login + CSRF |

---

## Slide 5: TQM Framework — PDCA Cycle

**Plan**: Define quality standards, validation rules, error categories

**Do**: Implement validation engine, rejection logic, audit logging

**Check**: Calculate DQS, run Pareto analysis, review audit logs

**Act**: Mark issues resolved, update validation config, track improvement

*Live demo: TQM Center page*

---

## Slide 6: Data Quality Score

**Formula:**
```
DQS = Completeness(30%) + Validity(30%)
    + Uniqueness(20%) + Consistency(20%)
```

| Dimension | Measures |
|-----------|---------|
| Completeness | Required fields populated |
| Validity | Correct email, phone, date formats |
| Uniqueness | No duplicate email or Employee ID |
| Consistency | Designation matches department |

*Live demo: Data Quality Center*

---

## Slide 7: Pareto Analysis

**80/20 Rule Applied to Data Errors**

- Top error categories identified and ranked by frequency
- Pareto chart shows cumulative impact
- Focus improvement efforts on top 2–3 categories

*Live demo: TQM → Pareto Analysis*

---

## Slide 8: Validation Lab

**Interactive Demonstration**
- Test valid vs. invalid email addresses
- Test valid vs. invalid Indian phone numbers
- Test duplicate detection
- Test missing required fields
- Test negative salary

Each test records a validation event (counters shown on dashboard)

*Live demo: Validation Lab page*

---

## Slide 9: Results & Improvement

*(To be updated with actual measurements from the running system)*

- Data Quality Score before seeding intentional errors: X%
- Data Quality Score after resolution: Y%
- Total validation attempts prevented: Z
- Audit log entries generated: N

---

## Slide 10: Conclusion & Future Scope

**What Was Achieved**
- Full-stack employee management system with TQM integration
- Transparent, formula-based quality measurement
- Real audit logging and improvement tracking

**Future Scope**
- PostgreSQL for production
- Email alerts for quality threshold breaches
- ML-based anomaly detection
- API integration with payroll systems

---

## Viva Questions & Answers

**Q1: What is TQM?**
> Total Quality Management is a management approach that focuses on continuous improvement of processes, products, and services by involving all members of an organization. It uses tools like PDCA cycle, Pareto analysis, and root cause analysis.

**Q2: What is a PDCA cycle?**
> PDCA stands for Plan-Do-Check-Act. It is a continuous improvement loop. In VeriQ: we Plan the validation rules, Do the implementation, Check the quality scores, and Act by resolving issues and refining rules.

**Q3: What is a Data Quality Score?**
> DQS is a weighted average of four dimensions: Completeness (30%), Validity (30%), Uniqueness (20%), and Consistency (20%). Each dimension is calculated using a transparent formula from actual database records.

**Q4: What is Pareto Analysis?**
> The Pareto principle (80/20 rule) states that roughly 80% of problems come from 20% of causes. In VeriQ, we rank validation error categories by frequency and display a Pareto chart to identify which error types cause the most data quality issues.

**Q5: What is Root Cause Analysis?**
> RCA is a method of identifying the fundamental cause of a problem rather than treating symptoms. VeriQ identifies 5 root causes of data quality issues: incorrect data entry, missing information, duplicate records, inconsistent formats, and department-designation mismatches.

**Q6: Why use SQLite for development?**
> SQLite is a file-based database that requires no installation, making it ideal for local development. VeriQ uses SQLAlchemy ORM, which means switching to PostgreSQL for production requires only a configuration change.

**Q7: How does the audit log work?**
> Every employee creation, update, or deletion is recorded in the audit_logs table within the same database transaction. The log stores the timestamp, user, action type, and before/after values (as JSON). Logs are append-only through the application interface.

**Q8: What validation rules does VeriQ enforce?**
> - Email: RFC 5322 format
> - Phone: Indian 10-digit mobile (starts with 6, 7, 8, or 9)
> - Salary: Must be greater than zero
> - Employee ID: Pattern EMP-NNNN (unique)
> - Joining date: Cannot be in the future
> - Uniqueness: Duplicate email and Employee ID are rejected

**Q9: What is the difference between the Validation Lab and actual employee creation?**
> The Validation Lab is a sandboxed test environment. Tests run against the validation engine but do NOT create any real employee records. Only if the user explicitly clicks "Save as Employee" does a record get created. This separation prevents test data from polluting the production database.

**Q10: What is CSRF protection?**
> Cross-Site Request Forgery (CSRF) is an attack where a malicious website tricks a user's browser into making unauthorized requests. Flask-WTF generates a CSRF token for each session. All POST/PUT/DELETE API requests must include this token, preventing unauthorized external requests.
