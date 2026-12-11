import React, { useState, useEffect } from 'react';
import { employeesAPI, departmentsAPI, auditAPI, industryAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import CountrySelect from '../components/ui/CountrySelect';
import DepartmentSelect from '../components/ui/DepartmentSelect';
import { COUNTRIES, getCountryByName, SUPPORTED_CURRENCIES } from '../utils/countries';
import { formatINR, formatUSD } from '../utils/currencyFormatters';
import { validateFullName, validateEmail, validatePhone } from '../utils/validators';

export default function EmployeeFormModal({
  isOpen,
  onClose,
  employeeToEdit = null,
  onSuccess,
}) {
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    country: 'India',
    phone: '',
    salary_currency: 'INR',
    salary_period: 'Annual',
    salary: '',
    department_id: '',
    location_id: '',
    designation: '',
    employment_type: 'full_time',
    custom_fields: {},
    joining_date: new Date().toISOString().split('T')[0],
    status: 'Active',
  });
  const [departments, setDepartments] = useState([]);
  const [locations, setLocations] = useState([]);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  const { industryConfig } = useAuth();
  const toast = useToast();
  const customFieldSchema = industryConfig?.custom_fields || [];

  useEffect(() => {
    departmentsAPI
      .getAll()
      .then((res) => setDepartments(res.data.departments || []))
      .catch(() => toast.error('Failed to load department options'));
    industryAPI
      .getLocations()
      .then((res) => setLocations(res.data.locations || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (employeeToEdit) {
      setFormData({
        full_name: employeeToEdit.full_name || '',
        email: employeeToEdit.email || '',
        country: employeeToEdit.country || 'India',
        phone: employeeToEdit.phone || '',
        salary_currency: employeeToEdit.currency || employeeToEdit.salary_currency || 'INR',
        salary_period: employeeToEdit.salary_period || 'Annual',
        department_id: employeeToEdit.department_id ? String(employeeToEdit.department_id) : '',
        location_id: employeeToEdit.location_id ? String(employeeToEdit.location_id) : '',
        designation: employeeToEdit.designation || '',
        employment_type: employeeToEdit.employment_type || 'full_time',
        custom_fields: employeeToEdit.custom_fields || {},
        joining_date: employeeToEdit.joining_date || new Date().toISOString().split('T')[0],
        salary: employeeToEdit.base_salary != null ? String(employeeToEdit.base_salary) : (employeeToEdit.salary ? String(employeeToEdit.salary) : ''),
        status: employeeToEdit.status || 'Active',
      });
      setIsDirty(false);
    } else {
      setFormData({
        full_name: '',
        email: '',
        country: 'India',
        phone: '',
        salary_currency: 'INR',
        salary_period: 'Annual',
        department_id: '',
        location_id: '',
        designation: '',
        employment_type: 'full_time',
        custom_fields: {},
        joining_date: new Date().toISOString().split('T')[0],
        salary: '',
        status: 'Active',
      });
      setIsDirty(false);
    }
    setErrors({});
  }, [employeeToEdit, isOpen]);

  const handleCountryChange = (e) => {
    const newCountryName = e.target.value;
    const countryInfo = getCountryByName(newCountryName);
    setFormData((prev) => {
      // If user hasn't explicitly set a different currency, auto-match the country default
      const nextCurrency = countryInfo.currency === 'USD' ? 'USD' : 'INR';
      return {
        ...prev,
        country: newCountryName,
        salary_currency: nextCurrency,
      };
    });
    setIsDirty(true);
    if (errors.country) setErrors((prev) => ({ ...prev, country: '' }));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setIsDirty(true);
    // Clear inline error on field change
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validateFrontend = () => {
    const newErrors = {};

    const nameCheck = validateFullName(formData.full_name);
    if (!nameCheck.valid) {
      newErrors.full_name = nameCheck.message;
    }

    const emailCheck = validateEmail(formData.email);
    if (!emailCheck.valid) {
      newErrors.email = emailCheck.message;
    }

    const countryInfo = getCountryByName(formData.country);
    const phoneCheck = validatePhone(formData.phone, countryInfo.dial);
    if (!phoneCheck.valid) {
      newErrors.phone = phoneCheck.message;
    }

    if (!formData.department_id) {
      newErrors.department_id = 'Please select an assigned department';
    }

    if (!formData.designation.trim() || formData.designation.trim().length < 2) {
      newErrors.designation = 'Job title must be at least 2 characters';
    }

    if (!formData.joining_date) {
      newErrors.joining_date = 'Joining date is required';
    } else {
      const selectedDate = new Date(formData.joining_date);
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      if (selectedDate > today) {
        newErrors.joining_date = 'Joining date cannot be in the future';
      }
    }

    const salNum = parseFloat(formData.salary);
    if (!formData.salary || isNaN(salNum) || salNum <= 0) {
      newErrors.salary = 'Salary must be a positive number greater than 0';
    }

    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = validateFrontend();
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      toast.error('Please correct the highlighted form errors');

      const failureReason = Object.entries(clientErrors)
        .map(([k, v]) => `${k}: ${v}`)
        .join('; ');
      const desc = `Form validation blocked: ${Object.entries(clientErrors)
        .map(([k, v]) => `${k} (${v})`)
        .join(', ')}`;

      // Record client-side validation failure in the immutable audit trail
      auditAPI.logClientEvent({
        action: employeeToEdit ? 'EMPLOYEE_UPDATE_BLOCKED' : 'EMPLOYEE_CREATE_BLOCKED',
        entity_type: 'employee',
        entity_id: employeeToEdit?.id || null,
        failure_stage: 'validation',
        failure_reason: failureReason,
        error_category: 'validation',
        status_code: 400,
        result: 'FAILURE',
        description: desc,
        errors: clientErrors,
        new_values: formData,
      }).catch((err) => console.error('Audit client event logging failed:', err));
      return;
    }

    setLoading(true);
    try {
      const payload = {
        ...formData,
        country: formData.country,
        salary_currency: formData.salary_currency,
        currency: formData.salary_currency,
        salary_period: formData.salary_period || 'Annual',
        department_id: parseInt(formData.department_id, 10),
        location_id: formData.location_id ? parseInt(formData.location_id, 10) : null,
        salary: parseFloat(formData.salary),
        base_salary: parseFloat(formData.salary),
      };

      if (employeeToEdit) {
        const res = await employeesAPI.update(employeeToEdit.id, payload);
        toast.success(res.data.message || 'Employee record updated');
      } else {
        const res = await employeesAPI.create(payload);
        toast.success(res.data.message || 'Employee created successfully');
      }

      setIsDirty(false);
      onSuccess();
      onClose();
    } catch (err) {
      if (err.response?.data?.errors) {
        setErrors(err.response.data.errors);
      }
      toast.error(err.formattedMessage || 'Failed to save employee record');

      // Record network/unhandled client-side submission failures
      if (!err.response || err.response.status >= 500) {
        auditAPI.logClientEvent({
          action: employeeToEdit ? 'EMPLOYEE_UPDATE_NETWORK_ERROR' : 'EMPLOYEE_CREATE_NETWORK_ERROR',
          entity_type: 'employee',
          entity_id: employeeToEdit?.id || null,
          failure_stage: 'api',
          failure_reason: err.formattedMessage || err.message || 'Network error on employee submission',
          error_category: 'api',
          status_code: err.response?.status || 0,
          result: 'FAILURE',
          description: `Server exception during employee submission: ${err.message || 'Unknown network error'}`,
          new_values: formData,
        }).catch(() => {});
      }
    } finally {
      setLoading(false);
    }
  };

  const handleModalClose = () => {
    if (isDirty) {
      if (window.confirm('You have unsaved changes. Are you sure you want to discard them?')) {
        onClose();
      }
    } else {
      onClose();
    }
  };

  const currentCountry = getCountryByName(formData.country);
  const currencySymbol = formData.salary_currency === 'USD' ? '$' : '₹';

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleModalClose}
      title={employeeToEdit ? `Edit Employee (${employeeToEdit.employee_id})` : 'Register New Employee'}
      subtitle="Total Quality Management controlled employee onboarding record"
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Full Name */}
          <Input
            label="Full Name"
            name="full_name"
            value={formData.full_name}
            onChange={handleChange}
            placeholder="e.g. Dr. Marcus Vance"
            required
            error={errors.full_name}
          />

          {/* Email */}
          <Input
            label="Work Email"
            name="email"
            type="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="marcus.vance@company.com"
            required
            error={errors.email}
          />

          {/* Country Selection */}
          <div className="space-y-1.5">
            <label className="block text-[13.5px] font-semibold text-charcoal-800 dark:text-ivory-200">
              Country <span className="text-coral">*</span>
            </label>
            <CountrySelect
              value={formData.country}
              onChange={(selectedC) => {
                handleCountryChange({ target: { value: selectedC.name } });
              }}
            />
            {errors.country && (
              <p className="text-[12.5px] font-medium text-coral">{errors.country}</p>
            )}
          </div>

          {/* Phone Number with Dial Code Prefix */}
          <div className="space-y-1.5">
            <label className="block text-[13.5px] font-semibold text-charcoal-800 dark:text-ivory-200">
              Phone Number <span className="text-coral">*</span>
            </label>
            <div className="relative flex rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-900 focus-within:border-lime focus-within:ring-2 focus-within:ring-lime/20 overflow-hidden">
              <span className="inline-flex items-center px-3 text-xs font-mono font-bold bg-canvas-muted dark:bg-charcoal-800 text-charcoal-700 dark:text-lavender border-r border-canvas-border dark:border-charcoal-700 select-none">
                {currentCountry.dial}
              </span>
              <input
                type="text"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder={currentCountry.dial === '+91' ? '9876543210' : '(415) 555-2671'}
                className="w-full bg-transparent px-3 py-2 text-sm text-charcoal-900 dark:text-ivory placeholder-muted-light focus:outline-none"
              />
            </div>
            {errors.phone ? (
              <p className="text-[12.5px] font-medium text-coral">{errors.phone}</p>
            ) : (
              <p className="text-[11.5px] text-muted-dark dark:text-muted-light font-mono">
                E.164 auto-normalization applied
              </p>
            )}
          </div>

          {/* Department Select */}
          <div className="space-y-1.5">
            <label className="block text-[13.5px] font-semibold text-charcoal-800 dark:text-ivory-200">
              Department <span className="text-coral">*</span>
            </label>
            <DepartmentSelect
              departments={departments}
              value={formData.department_id}
              onChange={handleChange}
              error={errors.department_id}
            />
          </div>

          {/* Designation */}
          <Input
            label="Designation / Role"
            name="designation"
            value={formData.designation}
            onChange={handleChange}
            placeholder="e.g. Principal Systems Architect"
            required
            error={errors.designation}
          />

          {/* Joining Date */}
          <Input
            label="Joining Date"
            name="joining_date"
            type="date"
            value={formData.joining_date}
            onChange={handleChange}
            required
            error={errors.joining_date}
            helperText="Cannot be set in future"
          />

          {/* Salary Currency, Period & Amount */}
          <div className="space-y-2 col-span-1 sm:col-span-2 p-3.5 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-canvas-subtle/50 dark:bg-charcoal-900/50">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-[13.5px] font-semibold text-charcoal-800 dark:text-ivory-200">
                Remuneration & Compensation <span className="text-coral">*</span>
              </label>

              <div className="flex items-center gap-2">
                {/* Frequency: Annual vs Monthly */}
                <div className="flex items-center gap-1 bg-white dark:bg-charcoal-800 p-0.5 rounded-lg border border-canvas-border dark:border-charcoal-700">
                  <button
                    type="button"
                    onClick={() => {
                      setFormData((prev) => ({ ...prev, salary_period: 'Annual' }));
                      setIsDirty(true);
                    }}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                      formData.salary_period === 'Annual'
                        ? 'bg-lime text-charcoal-950 font-bold shadow-xs'
                        : 'text-muted-dark dark:text-muted-light hover:text-charcoal-900 dark:hover:text-ivory'
                    }`}
                  >
                    Annual (Yearly)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFormData((prev) => ({ ...prev, salary_period: 'Monthly' }));
                      setIsDirty(true);
                    }}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                      formData.salary_period === 'Monthly'
                        ? 'bg-lime text-charcoal-950 font-bold shadow-xs'
                        : 'text-muted-dark dark:text-muted-light hover:text-charcoal-900 dark:hover:text-ivory'
                    }`}
                  >
                    Monthly
                  </button>
                </div>

                {/* Currency: INR vs USD */}
                <div className="flex items-center gap-1 bg-white dark:bg-charcoal-800 p-0.5 rounded-lg border border-canvas-border dark:border-charcoal-700">
                  {SUPPORTED_CURRENCIES.map((curr) => (
                    <button
                      key={curr.code}
                      type="button"
                      onClick={() => {
                        setFormData((prev) => ({ ...prev, salary_currency: curr.code }));
                        setIsDirty(true);
                      }}
                      className={`px-2 py-1 text-xs font-mono font-bold rounded-md transition-all ${
                        formData.salary_currency === curr.code
                          ? 'bg-plum dark:bg-charcoal-700 text-ivory shadow-xs'
                          : 'text-muted-dark dark:text-muted-light hover:text-charcoal-900 dark:hover:text-ivory'
                      }`}
                    >
                      {curr.code} ({curr.symbol})
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="relative flex rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-900 focus-within:border-lime focus-within:ring-2 focus-within:ring-lime/20 overflow-hidden">
              <span className="inline-flex items-center px-3.5 text-xs font-mono font-bold bg-canvas-muted dark:bg-charcoal-800 text-charcoal-700 dark:text-lavender border-r border-canvas-border dark:border-charcoal-700 select-none">
                {currencySymbol}
              </span>
              <input
                type="number"
                name="salary"
                step={formData.salary_period === 'Monthly' ? '100' : '1000'}
                value={formData.salary}
                onChange={handleChange}
                placeholder={
                  formData.salary_currency === 'INR'
                    ? formData.salary_period === 'Monthly' ? '75000' : '950000'
                    : formData.salary_period === 'Monthly' ? '6500' : '85000'
                }
                className="w-full bg-transparent px-3.5 py-2.5 text-sm text-charcoal-900 dark:text-ivory placeholder-muted-light focus:outline-none font-mono"
              />
              <span className="inline-flex items-center px-3 text-xs font-semibold text-muted-dark dark:text-muted-light bg-canvas-subtle dark:bg-charcoal-800/60 border-l border-canvas-border dark:border-charcoal-700 select-none">
                {formData.salary_period === 'Monthly' ? '/ month' : '/ year'}
              </span>
            </div>

            {/* Live calculation and conversion preview */}
            {formData.salary && !isNaN(Number(formData.salary)) && Number(formData.salary) > 0 && (
              <div className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-canvas-muted/60 dark:bg-charcoal-800/60 border border-canvas-border dark:border-charcoal-700 text-charcoal-700 dark:text-ivory-300">
                <span className="font-medium text-muted-dark dark:text-muted-light">
                  {formData.salary_period === 'Monthly' ? 'Calculated Annualized Payroll (× 12):' : 'Equivalent Monthly Remuneration (÷ 12):'}
                </span>
                <span className="font-mono font-bold text-charcoal-900 dark:text-lime">
                  {formData.salary_period === 'Monthly'
                    ? (formData.salary_currency === 'USD'
                        ? formatUSD(Number(formData.salary) * 12)
                        : formatINR(Number(formData.salary) * 12))
                    : (formData.salary_currency === 'USD'
                        ? formatUSD(Number(formData.salary) / 12)
                        : formatINR(Number(formData.salary) / 12))}
                </span>
              </div>
            )}

            {errors.salary && (
              <p className="text-[12.5px] font-medium text-coral">{errors.salary}</p>
            )}
          </div>

          {/* Status */}
          <div className="space-y-1.5">
            <label className="block text-[13.5px] font-semibold text-charcoal-800 dark:text-ivory-200">
              Employment Status <span className="text-coral">*</span>
            </label>
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="form-input"
            >
              <option value="Active">Active</option>
              <option value="Probation">Probation</option>
              <option value="Suspended">Suspended</option>
              <option value="Resigned">Resigned</option>
              <option value="Offboarded">Offboarded</option>
              <option value="Terminated">Terminated</option>
            </select>
          </div>
        </div>

        {/* Location / Operational Unit & Employment Type */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-[13.5px] font-semibold text-charcoal-800 dark:text-ivory-200">
              {industryConfig?.terminology?.unit_singular || 'Assigned Location / Unit'}
            </label>
            <select
              name="location_id"
              value={formData.location_id}
              onChange={handleChange}
              className="form-input"
            >
              <option value="">Primary HQ / Default</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name} ({loc.code})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[13.5px] font-semibold text-charcoal-800 dark:text-ivory-200">
              Employment Type
            </label>
            <select
              name="employment_type"
              value={formData.employment_type}
              onChange={handleChange}
              className="form-input"
            >
              <option value="full_time">Full Time</option>
              <option value="part_time">Part Time</option>
              <option value="contract">Contract / Vendor</option>
              <option value="intern">Intern / Trainee</option>
            </select>
          </div>
        </div>

        {/* Dynamic Industry Custom Fields */}
        {customFieldSchema.length > 0 && (
          <div className="p-3.5 rounded-xl bg-canvas-subtle dark:bg-charcoal-800/50 border border-canvas-border dark:border-charcoal-700 space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#138A83] dark:text-[#55C7BA]">
              {industryConfig?.industry_label || 'Industry'} Specific Attributes
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {customFieldSchema.map((cf) => (
                <div key={cf.key} className="space-y-1">
                  <label className="block text-xs font-semibold text-charcoal-800 dark:text-ivory-200">
                    {cf.label} {cf.required && <span className="text-coral">*</span>}
                  </label>
                  <input
                    type="text"
                    value={formData.custom_fields?.[cf.key] || ''}
                    onChange={(e) => {
                      setFormData((prev) => ({
                        ...prev,
                        custom_fields: { ...(prev.custom_fields || {}), [cf.key]: e.target.value },
                      }));
                      setIsDirty(true);
                    }}
                    placeholder={`Enter ${cf.label}`}
                    className="form-input text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-canvas-border dark:border-charcoal-700 mt-6">
          <Button type="button" variant="ghost" onClick={handleModalClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={loading}>
            {employeeToEdit ? 'Save Employee Changes' : 'Confirm & Register Employee'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
