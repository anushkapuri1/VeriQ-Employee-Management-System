# VeriQ — Manual Testing Checklist

> Use this checklist for the college demonstration viva.
> Check each item after verifying it works end-to-end.

---

## 1. Authentication
- [ ] Login page loads at /login
- [ ] Admin credentials (admin@veriq.local / Admin@123) log in successfully
- [ ] Invalid password shows error message
- [ ] Empty email shows validation error
- [ ] Logged-in user sees their name in top navigation
- [ ] Logout redirects to login page
- [ ] Accessing /dashboard without login redirects to /login

## 2. Executive Dashboard
- [ ] Dashboard loads with correct total employee count
- [ ] Active/Inactive employee counts match database
- [ ] Complete/Incomplete record counts are accurate
- [ ] Data Quality Score is calculated (not hardcoded)
- [ ] Employee growth chart renders with data
- [ ] Department distribution chart renders with data
- [ ] Recent activity feed shows latest audit events
- [ ] Adding a new employee updates dashboard metrics

## 3. Employee Listing
- [ ] Employee table loads with all sample employees
- [ ] Search by name filters the table
- [ ] Search by email filters the table
- [ ] Filter by department works
- [ ] Filter by status (Active/Inactive) works
- [ ] Clicking column headers sorts the table
- [ ] Pagination works (if more than 10 employees)
- [ ] Empty state shows when no results match

## 4. Employee Creation
- [ ] "Add Employee" form loads
- [ ] Submitting empty form shows required field errors
- [ ] Invalid email format shows error
- [ ] Invalid phone (less than 10 digits) shows error
- [ ] Negative salary shows error
- [ ] Duplicate email shows "already exists" error
- [ ] Duplicate Employee ID shows "already exists" error
- [ ] Valid form saves successfully and redirects
- [ ] Success toast notification appears
- [ ] New employee appears in the employee list
- [ ] Audit log entry created for the new employee

## 5. Employee Edit
- [ ] Edit form pre-populates with current values
- [ ] Changing name saves correctly
- [ ] Changing department saves correctly
- [ ] Setting invalid email shows error
- [ ] Setting another employee's email shows duplicate error
- [ ] Update creates an audit log entry with before/after values

## 6. Employee Deletion
- [ ] Delete button shows confirmation dialog
- [ ] Canceling does not delete the employee
- [ ] Confirming deletion removes the employee
- [ ] Deletion creates an audit log entry
- [ ] Deleted employee no longer appears in the list

## 7. CSV Import
- [ ] Upload a valid CSV → all records import successfully
- [ ] Upload CSV with invalid email → error report shows which rows failed
- [ ] Upload CSV with duplicate email → rejected with explanation
- [ ] Import count in dashboard updates after successful import

## 8. CSV Export
- [ ] Export button downloads a CSV file
- [ ] CSV contains all visible employees (respecting current filter)
- [ ] CSV columns are correctly labeled
- [ ] Special characters in names are correctly escaped

## 9. Data Quality Center
- [ ] Overall DQS score displays
- [ ] Completeness, Validity, Uniqueness, Consistency percentages display
- [ ] Formula explanation is visible
- [ ] Data quality issues table loads
- [ ] Marking an issue as "Resolved" updates its status
- [ ] Quality trend chart renders

## 10. Validation Lab
- [ ] Entering an invalid email shows FAIL result with explanation
- [ ] Entering a valid email shows PASS result
- [ ] Entering an invalid phone (8 digits) shows FAIL
- [ ] Entering a valid Indian phone (10 digits, starts 9) shows PASS
- [ ] Entering a negative salary shows FAIL
- [ ] Validation attempt counter increments on each test
- [ ] Test data is NOT saved to the employee database

## 11. TQM Center
- [ ] PDCA cycle section loads and is readable
- [ ] Root cause analysis section displays the 5 categories
- [ ] Continuous improvement section shows resolved vs. unresolved
- [ ] Pareto chart renders with error category data
- [ ] Quality improvement goals display with progress bars

## 12. Audit Logs
- [ ] Audit log page loads with all recorded events
- [ ] Filter by action type (CREATE/UPDATE/DELETE) works
- [ ] Filter by date range works
- [ ] Filter by Employee ID works
- [ ] No passwords or tokens visible in any log entry
- [ ] Audit CSV export downloads correctly

## 13. Reports
- [ ] Employee summary report generates
- [ ] Department report generates
- [ ] Data quality report generates
- [ ] Validation error report generates
- [ ] Audit activity report generates
- [ ] Date filter applies correctly to reports
- [ ] Print view formats cleanly

## 14. Settings
- [ ] Profile settings page loads
- [ ] Username can be updated
- [ ] Password change requires current password
- [ ] Theme toggle switches between light and dark mode
- [ ] Theme preference persists after page refresh
- [ ] Department management: can add new department
- [ ] Department management: can edit department name
- [ ] Designation management: can add new designation

## 15. Responsive Layout
- [ ] Sidebar collapses on mobile
- [ ] Tables scroll horizontally on small screens
- [ ] Dashboard cards stack on mobile
- [ ] Forms are usable on tablet screen size

## 16. Error Handling
- [ ] Backend server down → appropriate error message shown (not blank page)
- [ ] Network error → toast notification with message
- [ ] 404 route → helpful "page not found" message

---

## Automated Test Commands

```bash
cd backend
venv\Scripts\activate
pytest tests/ -v
```

Expected: All tests PASS

---

*Last updated: Commit 29 — Documentation & Bug Fixes*
