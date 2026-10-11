import React, { useState, useEffect } from 'react';
import { employeesAPI, departmentsAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';

export default function EmployeeFormModal({
  isOpen,
  onClose,
  employeeToEdit = null,
  onSuccess,
}) {
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    department_id: '',
    designation: '',
    joining_date: new Date().toISOString().split('T')[0],
    salary: '',
    status: 'Active',
  });
  const [departments, setDepartments] = useState([]);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  const toast = useToast();

  useEffect(() => {
    // Load departments for the dropdown
    departmentsAPI
      .getAll()
      .then((res) => setDepartments(res.data.departments || []))
      .catch(() => toast.error('Failed to load department options'));
  }, []);

  useEffect(() => {
    if (employeeToEdit) {
      setFormData({
        full_name: employeeToEdit.full_name || '',
        email: employeeToEdit.email || '',
        phone: employeeToEdit.phone || '',
        department_id: employeeToEdit.department_id ? String(employeeToEdit.department_id) : '',
        designation: employeeToEdit.designation || '',
        joining_date: employeeToEdit.joining_date || new Date().toISOString().split('T')[0],
        salary: employeeToEdit.salary ? String(employeeToEdit.salary) : '',
        status: employeeToEdit.status || 'Active',
      });
      setIsDirty(false);
    } else {
      setFormData({
        full_name: '',
        email: '',
        phone: '',
        department_id: '',
        designation: '',
        joining_date: new Date().toISOString().split('T')[0],
        salary: '',
        status: 'Active',
      });
      setIsDirty(false);
    }
    setErrors({});
  }, [employeeToEdit, isOpen]);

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

    if (!formData.full_name.trim()) {
      newErrors.full_name = 'Full name is required';
    } else if (formData.full_name.trim().length < 2) {
      newErrors.full_name = 'Name must be at least 2 characters';
    }

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!formData.email.trim()) {
      newErrors.email = 'Email address is required';
    } else if (!emailRegex.test(formData.email.trim())) {
      newErrors.email = 'Enter a valid email address format (user@domain.com)';
    }

    const phoneClean = formData.phone.replace(/[\s\-().+]/g, '');
    if (!formData.phone.trim()) {
      newErrors.phone = 'Phone number is required';
    } else if (!/^\d+$/.test(phoneClean) || phoneClean.length < 7 || phoneClean.length > 15) {
      newErrors.phone = 'Phone must contain 7 to 15 numeric digits';
    }

    if (!formData.department_id) {
      newErrors.department_id = 'Please select an assigned department';
    }

    if (!formData.designation.trim()) {
      newErrors.designation = 'Designation/Job title is required';
    }

    if (!formData.joining_date) {
      newErrors.joining_date = 'Joining date is required';
    } else {
      const selectedDate = new Date(formData.joining_date);
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      if (selectedDate > today) {
        newErrors.joining_date = 'Joining date cannot be set in the future';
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
      toast.warning('Please correct the highlighted form errors');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        ...formData,
        department_id: parseInt(formData.department_id, 10),
        salary: parseFloat(formData.salary),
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
            placeholder="marcus.vance@veriq.demo"
            required
            error={errors.email}
          />

          {/* Phone */}
          <Input
            label="Phone Number"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            placeholder="+1 (555) 234-5678"
            required
            error={errors.phone}
            helperText="Include standard 7-15 digits"
          />

          {/* Department Select */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold tracking-wide uppercase text-charcoal-700 dark:text-ivory-200">
              Department <span className="text-coral">*</span>
            </label>
            <select
              name="department_id"
              value={formData.department_id}
              onChange={handleChange}
              className={`form-input ${errors.department_id ? 'form-input-error' : ''}`}
            >
              <option value="">Select Department...</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name} ({dept.code || 'N/A'})
                </option>
              ))}
            </select>
            {errors.department_id && (
              <p className="text-xs font-medium text-coral">{errors.department_id}</p>
            )}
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

          {/* Salary */}
          <Input
            label="Annual Remuneration (USD)"
            name="salary"
            type="number"
            step="1000"
            value={formData.salary}
            onChange={handleChange}
            placeholder="120000"
            required
            error={errors.salary}
            mono
          />

          {/* Status */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold tracking-wide uppercase text-charcoal-700 dark:text-ivory-200">
              Employment Status <span className="text-coral">*</span>
            </label>
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="form-input"
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="On Leave">On Leave</option>
              <option value="Terminated">Terminated</option>
            </select>
          </div>
        </div>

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
