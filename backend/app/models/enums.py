import enum

class UserRole(str, enum.Enum):
    SUPER_ADMIN = "SUPER_ADMIN"
    COMPANY_OWNER = "COMPANY_OWNER"
    COMPANY_ADMIN = "COMPANY_ADMIN"
    HR_MANAGER = "HR_MANAGER"
    ACCOUNTANT = "ACCOUNTANT"
    EMPLOYEE = "EMPLOYEE"
    CUSTOM = "CUSTOM"

class CompanyStatus(str, enum.Enum):
    PENDING_EMAIL_VERIFICATION = "pending_email_verification"
    PENDING_REVIEW = "pending_review"
    VERIFIED = "verified"
    ACTIVE = "active"
    REJECTED = "rejected"
    SUSPENDED = "suspended"


class RegistrationStatus(str, enum.Enum):
    EMAIL_VERIFICATION_PENDING = "email_verification_pending"
    COMPANY_APPROVAL_PENDING = "company_approval_pending"
    INVITATION_PENDING = "invitation_pending"
    PENDING_ROLE_ASSIGNMENT = "pending_role_assignment"
    ACTIVE = "active"
    REJECTED = "rejected"
    SUSPENDED = "suspended"

class EmploymentStatus(str, enum.Enum):
    ACTIVE = "active"
    PROBATION = "probation"
    SUSPENDED = "suspended"
    RESIGNED = "resigned"
    OFFBOARDED = "offboarded"
    TERMINATED = "terminated"

class InvitationStatus(str, enum.Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    EXPIRED = "expired"
    REVOKED = "revoked"

class ApprovalStatus(str, enum.Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    CHANGES_REQUESTED = "changes_requested"

class ApprovalCategory(str, enum.Enum):
    EMPLOYEE_CREATION = "employee_creation"
    EMPLOYEE_UPDATE = "employee_update"
    SALARY_CHANGE = "salary_change"
    DEPARTMENT_CHANGE = "department_change"
    STATUS_CHANGE = "status_change"
    PAYROLL_CHANGE = "payroll_change"

class CorrectionStatus(str, enum.Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"

class PayrollStatus(str, enum.Enum):
    DRAFT = "draft"
    CALCULATED = "calculated"
    REVIEW = "review"
    APPROVED = "approved"
    PROCESSED = "processed"
    FINALIZED = "finalized"

class PaymentStatus(str, enum.Enum):
    UNPAID = "unpaid"
    PROCESSING = "processing"
    INITIATED = "payment_initiated"
    CONFIRMED = "payment_confirmed"
    PAID = "paid"
    FAILED = "failed"

class DefectStatus(str, enum.Enum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    PENDING_REVIEW = "pending_review"
    RESOLVED = "resolved"
    REOPENED = "reopened"
    ACCEPTED_EXCEPTION = "accepted_exception"

class DefectSeverity(str, enum.Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"

class PdcaPhase(str, enum.Enum):
    PLAN = "plan"
    DO = "do"
    CHECK = "check"
    ACT = "act"
    COMPLETED = "completed"

class AuditOutcome(str, enum.Enum):
    SUCCESS = "SUCCESS"
    FAILURE = "FAILURE"
    DENIED = "DENIED"

class AuditHealthStatus(str, enum.Enum):
    HEALTHY = "HEALTHY"
    DEGRADED = "DEGRADED"
    FAILING = "FAILING"
