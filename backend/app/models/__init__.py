from app.models.base import db
from app.models.enums import (
    UserRole, CompanyStatus, RegistrationStatus, EmploymentStatus, InvitationStatus,
    ApprovalStatus, ApprovalCategory,
    CorrectionStatus, PayrollStatus, PaymentStatus, DefectStatus,
    DefectSeverity, PdcaPhase, AuditOutcome, AuditHealthStatus
)
from app.models.company import Company, CompanyMembership
from app.models.industry import CompanyIndustryConfig, CompanySettingsRecord, CompanyLocation
from app.models.rbac import Permission, Role, RolePermission, UserPermission
from app.models.financial import SalaryStructure, EmployeeSalaryRecord, EmployeeBankDetail
from app.models.registration import (
    Industry, IndustryDesignation, RegistrationRequest,
    UserDesignation, RoleAssignmentRequest, CompanyApproval
)
from app.models.user import User
from app.models.department import Department
from app.models.employee import Employee
from app.models.workforce_ops import (
    Skill, EmployeeSkill, EmployeeCertification,
    ProjectTeam, TeamMembership, WorkAssignment,
    Shift, ShiftAllocation, AttendanceRecord, HolidayCalendar,
    LeaveType, LeaveBalance, LeaveRequest, EmployeeDocument
)
from app.models.invitation import Invitation
from app.models.verification import EmailVerificationToken, PasswordResetToken, PhoneVerificationRecord
from app.models.correction_request import EmployeeCorrectionRequest
from app.models.validation import ValidationRule, ValidationRun, ValidationResult
from app.models.defect import DataDefect, DefectHistory
from app.models.payroll import (
    SalaryComponent, PayrollPeriod, PayrollEntry, PayrollAdjustment,
    Payslip, PaymentStatusRecord
)
from app.models.tqm import (
    PdcaCycle, FishboneAnalysis, FishboneCause, ParetoAnalysisSnapshot,
    ImprovementInitiative, ImprovementAction
)
from app.models.audit import AuditEvent, AuditSystemHealthEvent
from app.models.approval import ApprovalRequest, ApprovalRequestHistory, ApprovalPolicy
from app.models.platform_activity import PlatformActivityEvent, CompanyEnrollmentHistory
from app.models.notification import Notification

__all__ = [
    'db',
    'UserRole', 'CompanyStatus', 'RegistrationStatus', 'EmploymentStatus', 'InvitationStatus',
    'CorrectionStatus', 'PayrollStatus', 'PaymentStatus', 'DefectStatus',
    'DefectSeverity', 'PdcaPhase', 'AuditOutcome', 'AuditHealthStatus',
    'ApprovalStatus', 'ApprovalCategory',
    'Company', 'CompanyMembership',
    'CompanyIndustryConfig', 'CompanySettingsRecord', 'CompanyLocation',
    'Permission', 'Role', 'RolePermission', 'UserPermission',
    'SalaryStructure', 'EmployeeSalaryRecord', 'EmployeeBankDetail',
    'Industry', 'IndustryDesignation', 'RegistrationRequest',
    'UserDesignation', 'RoleAssignmentRequest', 'CompanyApproval',
    'User',
    'Department',
    'Employee',
    'Skill', 'EmployeeSkill', 'EmployeeCertification',
    'ProjectTeam', 'TeamMembership', 'WorkAssignment',
    'Shift', 'ShiftAllocation', 'AttendanceRecord', 'HolidayCalendar',
    'LeaveType', 'LeaveBalance', 'LeaveRequest', 'EmployeeDocument',
    'Invitation',
    'EmailVerificationToken', 'PasswordResetToken', 'PhoneVerificationRecord',
    'EmployeeCorrectionRequest',
    'ApprovalRequest', 'ApprovalRequestHistory', 'ApprovalPolicy',
    'PlatformActivityEvent', 'CompanyEnrollmentHistory',
    'ValidationRule', 'ValidationRun', 'ValidationResult',
    'DataDefect', 'DefectHistory',
    'SalaryComponent', 'PayrollPeriod', 'PayrollEntry', 'PayrollAdjustment',
    'Payslip', 'PaymentStatusRecord',
    'PdcaCycle', 'FishboneAnalysis', 'FishboneCause', 'ParetoAnalysisSnapshot',
    'ImprovementInitiative', 'ImprovementAction',
    'AuditEvent', 'AuditSystemHealthEvent',
    'Notification'
]
