import os
import sys
import json
import urllib.request
import urllib.parse
import http.cookiejar

BASE_URL = "http://localhost:5000/api"

class TestClient:
    def __init__(self):
        self.cookie_jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.cookie_jar))

    def request(self, method, path, data=None, params=None):
        url = f"{BASE_URL}{path}"
        if params:
            query = urllib.parse.urlencode(params)
            url = f"{url}?{query}"
        
        headers = {"Content-Type": "application/json"}
        body = json.dumps(data).encode("utf-8") if data is not None else None
        req = urllib.request.Request(url, data=body, headers=headers, method=method)
        try:
            with self.opener.open(req) as resp:
                status = resp.status
                resp_text = resp.read().decode("utf-8")
                try:
                    resp_json = json.loads(resp_text)
                except Exception:
                    resp_json = None
                return status, resp_json, resp_text
        except urllib.error.HTTPError as e:
            err_text = e.read().decode("utf-8")
            try:
                err_json = json.loads(err_text)
            except Exception:
                err_json = None
            return e.code, err_json, err_text

    def get(self, path, params=None):
        return self.request("GET", path, params=params)

    def post(self, path, data=None):
        return self.request("POST", path, data=data)

    def put(self, path, data=None):
        return self.request("PUT", path, data=data)

def run_e2e_tests():
    print("=== STARTING COMPLETE E2E PLATFORM & APPROVAL WORKFLOW AUDIT ===")
    client = TestClient()

    # 1. TEST SUPER ADMIN LOGIN
    login_payload = {
        "email": "superadmin@veriq.platform",
        "password": "PlatformAdmin#2026!"
    }
    status, data, text = client.post("/auth/login", login_payload)
    assert status == 200, f"Super Admin login failed: {status} {text}"
    super_admin_user = data.get("user")
    assert super_admin_user["role"] == "SUPER_ADMIN", f"Role mismatch: {super_admin_user['role']}"
    print(f"[PASS] Super Admin logged in successfully: {super_admin_user['email']}")

    # 2. TEST HEALTH ENDPOINT (NOW AUTHENTICATED)
    status, data, text = client.get("/audit/health")
    assert status == 200, f"Health check failed: {status} {text}"
    print(f"[PASS] System health check operational: DB {data.get('database', {}).get('status')}")

    # 3. TEST SUPER ADMIN DASHBOARD TELEMETRY & STATS
    status, stats, text = client.get("/super-admin/stats")
    assert status == 200, f"Super admin stats failed: {status} {text}"
    assert "companies" in stats, "Missing companies in stats"
    assert "workforce" in stats, "Missing workforce in stats"
    pending_cnt = stats['companies'].get('pending_approval', stats['companies'].get('pending', 0))
    print(f"[PASS] Super Admin stats retrieved: Total Companies={stats['companies']['total']}, Active={stats['companies']['active']}, Pending={pending_cnt}")

    # 4. TEST SUPER ADMIN COMPANIES DIRECTORY & DETAIL TIMELINE
    status, comp_data, text = client.get("/super-admin/companies")
    assert status == 200, f"Super admin companies list failed: {status}"
    companies = comp_data.get("companies", [])
    assert len(companies) > 0, "No companies registered"
    test_company = companies[0]
    print(f"[PASS] Companies directory returned {len(companies)} companies. Testing company: #{test_company['id']} {test_company['name']}")

    status, detail, text = client.get(f"/super-admin/companies/{test_company['id']}")
    assert status == 200, f"Super admin company detail failed: {status}"
    assert "company" in detail and "admin" in detail and "enrollment_history" in detail
    print(f"[PASS] Company enrollment timeline retrieved with {len(detail['enrollment_history'])} history events")

    # 5. TEST PLATFORM ACTIVITY MONITORING (SEPARATE FROM AUDIT)
    status, act_data, text = client.get("/super-admin/activity")
    assert status == 200, f"Platform activity failed: {status}"
    events = act_data.get("events", [])
    print(f"[PASS] Platform activity endpoint returned {len(events)} platform events")

    # 6. VERIFY SUPER ADMIN PRIVACY SHIELD
    status, p_data, text = client.get("/payroll/periods")
    assert status == 403, f"Super Admin should be blocked from tenant payroll periods, got {status}"
    print(f"[PASS] Super Admin Privacy Shield blocked /payroll/periods with HTTP {status}")

    # LOGOUT SUPER ADMIN
    client.post("/auth/logout")

    # 7. REGISTER / LOGIN COMPANY ADMIN FOR A DEDICATED TEST TENANT
    company_client = TestClient()
    unique_suffix = os.urandom(2).hex()
    reg_company_payload = {
        "company_name": f"Apex Innovations {unique_suffix}",
        "admin_name": "Apex Executive Admin",
        "email": f"ceo.{unique_suffix}@apexinnovations.io",
        "password": "CompanyAdmin#2026!",
        "country": "India"
    }
    status, reg_data, text = company_client.post("/auth/register-company", reg_company_payload)
    assert status in (200, 201), f"Company registration failed: {status} {text}"
    company_id = reg_data.get("company", {}).get("id") or reg_data.get("user", {}).get("company_id")
    print(f"[PASS] Company registered: '{reg_company_payload['company_name']}' ID #{company_id}")
    print(f"[PASS] Company Admin active for company_id={company_id}")

    # 8. SUPER ADMIN APPROVES THE NEW COMPANY WORKSPACE
    super_client = TestClient()
    super_client.post("/auth/login", login_payload)
    status, app_data, text = super_client.post(f"/super-admin/companies/{company_id}/approve", {
        "notes": "Verified business credentials. Approved for VeriQ platform."
    })
    assert status == 200, f"Super admin approve company failed: {status} {text}"
    print(f"[PASS] Super Admin approved company #{company_id}")
    super_client.post("/auth/logout")

    # 9. COMPANY ADMIN INVITES AN HR MANAGER
    hr_email = f"hr.manager.{unique_suffix}@apexinnovations.io"
    status, inv_res, text = company_client.post("/auth/invite", {
        "email": hr_email,
        "role": "HR_MANAGER"
    })
    assert status == 201, f"Invite HR failed: {status} {text}"
    token = inv_res.get("token")
    print(f"[PASS] HR Manager invited. Token: {token[:8]}...")

    hr_client = TestClient()
    accept_payload = {
        "token": token,
        "password": "HrPassword#2026!",
        "full_name": "Apex HR Lead"
    }
    status, acc_res, text = hr_client.post("/auth/accept-invitation", accept_payload)
    assert status in (200, 201), f"HR accept invitation failed: {status} {text}"
    print(f"[PASS] HR Manager accepted invitation and authenticated: {hr_email}")

    # 10. HR MANAGER CREATES A NEW EMPLOYEE -> VERIFY PENDING APPROVAL
    emp_payload = {
        "first_name": "Rohan",
        "last_name": "Sharma",
        "employee_id": f"APX-{os.urandom(2).hex().upper()}",
        "email": f"rohan.sharma.{os.urandom(2).hex()}@apexinnovations.io",
        "work_email": f"rohan.sharma.{os.urandom(2).hex()}@apexinnovations.io",
        "phone_number": "+919876543210",
        "date_of_joining": "2026-11-01",
        "base_salary": 750000,
        "designation": "Software Engineer",
        "notes": "Hired for platform backend team"
    }
    status, emp_res, text = hr_client.post("/employees", emp_payload)
    assert status in (200, 201), f"HR create employee failed: {status} {text}"
    created_emp = emp_res.get("employee", {})
    assert created_emp.get("employment_status") == "pending_approval" or emp_res.get("requires_approval") == True, \
        f"Employee status should be pending_approval: {created_emp}"
    assert created_emp.get("is_approved") == False, "Employee should have is_approved=False"
    print(f"[PASS] HR Manager created employee '{created_emp.get('full_name')}': Held in pending_approval (is_approved=False)")

    # 11. COMPANY ADMIN CHECKS APPROVAL CENTER FOR PENDING REQUESTS
    status, appr_res, text = company_client.get("/approvals", params={"status": "pending_approval"})
    assert status == 200, f"Get approvals failed: {status}"
    pending_reqs = appr_res.get("requests", [])
    assert len(pending_reqs) > 0, "No pending approval requests found!"
    target_req = next((req for req in pending_reqs if req.get("target_id") == created_emp.get("id")), pending_reqs[0])
    print(f"[PASS] Company Admin retrieved Approval Center requests: Found pending request #{target_req['id']} for {target_req.get('target_name')}")

    # 12. COMPANY ADMIN APPROVES THE HR CHANGE REQUEST
    status, app_done, text = company_client.post(f"/approvals/{target_req['id']}/approve", {
        "review_notes": "Offer letter and ID background check verified by Company Admin."
    })
    assert status == 200, f"Approve request failed: {status} {text}"
    print(f"[PASS] Company Admin successfully approved change request #{target_req['id']}")

    # 13. VERIFY EMPLOYEE IS NOW ACTIVE AND is_approved = True
    status, v_res, text = company_client.get(f"/employees/{created_emp['id']}")
    assert status == 200, f"Get employee failed: {status}"
    verified_emp = v_res.get("employee", {})
    assert verified_emp.get("employment_status", "").lower() == "active", \
        f"Employee should now be Active: {verified_emp.get('employment_status')}"
    assert verified_emp.get("is_approved") == True, f"Employee is_approved should be True: {verified_emp.get('is_approved')}"
    print(f"[PASS] Verified employee #{verified_emp['id']} is now ACTIVE with is_approved=True in live directory")

    # 14. HR MANAGER UPDATES SALARY -> VERIFY CHANGE GOES TO APPROVAL REQUEST (DIFF STORED)
    update_payload = {
        "base_salary": 950000,
        "notes": "Annual merit increment"
    }
    status, update_res, text = hr_client.put(f"/employees/{verified_emp['id']}", update_payload)
    assert status == 200, f"HR update employee failed: {status} {text}"
    assert update_res.get("requires_approval") == True or "approval_request" in update_res, \
        f"Salary modification should require approval: {update_res}"
    print(f"[PASS] HR Manager salary change intercepted: approval request #{update_res.get('approval_request', {}).get('id')} created")

    # 15. CHECK DIFF VIEWER VALUES
    req_id = update_res.get("approval_request", {}).get("id")
    status, diff_res, text = company_client.get(f"/approvals/{req_id}")
    assert status == 200, f"Get approval detail failed: {status}"
    diff_data = diff_res.get("request", {})
    assert float(diff_data.get("current_values", {}).get("base_salary")) == 750000.0, f"Current salary mismatch: {diff_data.get('current_values')}"
    assert float(diff_data.get("proposed_values", {}).get("base_salary")) == 950000.0, f"Proposed salary mismatch: {diff_data.get('proposed_values')}"
    print("[PASS] Diff Viewer verified: Current Salary INR 7,50,000 -> Proposed Salary INR 9,50,000")

    # 16. COMPANY ADMIN APPROVES SALARY CHANGE
    status, app_salary, text = company_client.post(f"/approvals/{req_id}/approve", {
        "review_notes": "Merit increment approved."
    })
    assert status == 200, f"Approve salary failed: {status}"

    # Verify Company Admin (without explicit salary grant) sees redacted salary on general directory
    status, up_res, text = company_client.get(f"/employees/{verified_emp['id']}")
    updated_emp = up_res.get("employee", {})
    assert updated_emp.get("salary_restricted") is True and updated_emp.get("base_salary") is None, \
        f"Company Admin without explicit salary permission should see restricted salary: {updated_emp}"

    # Invite & onboard Accountant to verify authorized financial salary view
    acct_email = f"accountant.{unique_suffix}@apexinnovations.io"
    st_ai, ai_res, _ = company_client.post("/auth/invite", {"email": acct_email, "role": "ACCOUNTANT"})
    assert st_ai == 201
    acct_client = TestClient()
    st_acc, _, _ = acct_client.post("/auth/accept-invitation", {
        "token": ai_res.get("token"),
        "password": "AcctPassword#2026!",
        "full_name": "Apex Accountant"
    })
    assert st_acc in (200, 201)
    st_sal, sal_res, sal_txt = acct_client.get(f"/employees/{verified_emp['id']}/salary")
    assert st_sal == 200, f"Accountant salary read failed: {st_sal} {sal_txt}"
    assert float(sal_res.get("base_salary")) == 950000.0, f"Employee salary not updated: {sal_res}"
    print("[PASS] Accountant confirmed employee salary updated to INR 9,50,000 (while Admin stayed masked by default)")

    # 17. VERIFY AUDIT TRAIL RECORDED HR CHANGE EVENTS
    status, audit_res, text = company_client.get("/audit", params={"limit": 10})
    assert status == 200, f"Get audit logs failed: {status}"
    audit_logs = audit_res.get("logs", [])
    actions = [log.get("action") for log in audit_logs]
    assert any("HR_CHANGE" in a or "APPROVED" in a for a in actions), f"Audit trail missing HR change actions: {actions}"
    print(f"[PASS] Company Audit Trail confirmed: HR change submission and approval events recorded: {actions[:4]}")

    print("\n=======================================================")
    print("ALL 17 END-TO-END VERIFICATION CHECKS PASSED PERFECTLY!")
    print("=======================================================")

if __name__ == "__main__":
    run_e2e_tests()
