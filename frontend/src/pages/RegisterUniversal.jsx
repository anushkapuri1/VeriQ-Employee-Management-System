import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck, User, Mail, Phone, Lock, Eye, EyeOff, ArrowRight, ArrowLeft,
  CheckCircle2, AlertCircle, Building2, Briefcase, KeyRound, Globe, Sparkles,
  Check, Layers, Sun, Moon, MapPin, Users, Hash, Loader2
} from 'lucide-react';
import { authAPI, invitationsAPI, geoAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import CountrySelect from '../components/ui/CountrySelect';
import SearchableSelect from '../components/ui/SearchableSelect';
import { getCountryByName } from '../utils/countries';
import {
  validateFullName,
  validateEmail,
  validatePassword,
  validatePhone,
  getPhoneMaxLength,
} from '../utils/validators';

const DEFAULT_ROLES = [
  { key: 'company_owner', label: 'Company Owner' },
  { key: 'company_admin', label: 'Company Admin' },
  { key: 'hr_manager', label: 'HR Manager' },
  { key: 'department_head', label: 'Department Head' },
  { key: 'team_leader', label: 'Team Leader / Supervisor' },
  { key: 'finance_manager', label: 'Finance / Payroll Manager' },
  { key: 'accountant', label: 'Accountant' },
  { key: 'it_admin', label: 'IT Administrator' },
  { key: 'recruitment_manager', label: 'Recruitment Manager' },
  { key: 'auditor', label: 'Auditor / Compliance Officer' },
  { key: 'employee', label: 'Employee' },
  { key: 'other_custom', label: 'Other / Custom Role' },
];

const DEFAULT_INDUSTRIES = [
  {
    key: 'it_software',
    label: 'IT & Software',
    suggested_designations: [
      { title: 'Project Manager' }, { title: 'Software Developer' }, { title: 'QA Engineer' },
      { title: 'UI/UX Designer' }, { title: 'DevOps Engineer' }, { title: 'Technical Lead' }
    ]
  },
  {
    key: 'retail',
    label: 'Shopping Mall / Retail',
    suggested_designations: [
      { title: 'Mall Manager' }, { title: 'Store Manager' }, { title: 'Cashier' },
      { title: 'Sales Executive' }, { title: 'Security Supervisor' }
    ]
  },
  {
    key: 'healthcare',
    label: 'Healthcare / Hospital',
    suggested_designations: [
      { title: 'Hospital Administrator' }, { title: 'Medical Superintendent' }, { title: 'Doctor' },
      { title: 'Nurse' }, { title: 'Nursing Supervisor' }, { title: 'Lab Technician' }
    ]
  },
  {
    key: 'hospitality',
    label: 'Hotel / Hospitality',
    suggested_designations: [
      { title: 'General Manager' }, { title: 'Front Office Manager' }, { title: 'Housekeeping Manager' },
      { title: 'Chef' }, { title: 'Restaurant Manager' }
    ]
  },
  {
    key: 'manufacturing',
    label: 'Manufacturing / Factory',
    suggested_designations: [
      { title: 'Plant Manager' }, { title: 'Production Manager' }, { title: 'Machine Operator' },
      { title: 'Safety Officer' }, { title: 'Quality Control Manager' }
    ]
  },
  {
    key: 'education',
    label: 'Education',
    suggested_designations: [
      { title: 'Principal' }, { title: 'HOD' }, { title: 'Teacher' },
      { title: 'Professor' }, { title: 'Academic Coordinator' }, { title: 'Librarian' }
    ]
  },
  {
    key: 'banking',
    label: 'Banking / Finance',
    suggested_designations: [
      { title: 'Branch Manager' }, { title: 'Relationship Manager' }, { title: 'Compliance Officer' }, { title: 'Credit Analyst' }
    ]
  },
  {
    key: 'logistics',
    label: 'Logistics / Warehouse',
    suggested_designations: [
      { title: 'Warehouse Manager' }, { title: 'Fleet Supervisor' }, { title: 'Dispatch Coordinator' }, { title: 'Delivery Executive' }
    ]
  },
  {
    key: 'construction',
    label: 'Construction',
    suggested_designations: [
      { title: 'Site Engineer' }, { title: 'Site Supervisor' }, { title: 'Safety Engineer' }, { title: 'Project Director' }
    ]
  },
  {
    key: 'other',
    label: 'Other',
    suggested_designations: [
      { title: 'Operations Manager' }, { title: 'Department Lead' }, { title: 'Coordinator' }
    ]
  },
];

const COMPANY_SIZES = [
  { key: '1-10', label: '1–10 employees' },
  { key: '11-50', label: '11–50 employees' },
  { key: '51-200', label: '51–200 employees' },
  { key: '201-500', label: '201–500 employees' },
  { key: '501-2000', label: '501–2000 employees' },
  { key: '2000+', label: '2000+ employees' },
  { key: 'custom', label: 'Custom Employee Count' },
];

const STEPS = [
  { id: 1, title: 'Personal Info' },
  { id: 2, title: 'Role & Designation' },
  { id: 3, title: 'Industry' },
  { id: 4, title: 'Organization' },
];

function extractToken(raw) {
  const s = (raw || '').trim();
  if (!s) return '';
  try {
    if (s.includes('http://') || s.includes('https://') || s.includes('?token=')) {
      const url = new URL(s.startsWith('http') ? s : `https://veriq.local${s.startsWith('/') ? '' : '/'}${s}`);
      return (url.searchParams.get('token') || url.searchParams.get('t') || s.split('/invitation/').pop() || '').trim();
    }
    if (s.includes('/invitation/')) {
      return s.split('/invitation/').pop().split('?')[0].trim();
    }
  } catch {
    // Fallback to raw string
  }
  return s;
}

export default function RegisterUniversal({ initialMode }) {
  const navigate = useNavigate();
  const { token: paramToken } = useParams();
  const [searchParams] = useSearchParams();
  const { registerUniversal } = useAuth();
  const toast = useToast();
  const { theme, toggleTheme } = useTheme();

  const urlToken = paramToken || searchParams.get('token') || '';
  const urlMode = initialMode || searchParams.get('mode') || (urlToken ? 'join_company' : '');

  const [step, setStep] = useState(1);
  const [catalogRoles, setCatalogRoles] = useState(DEFAULT_ROLES);
  const [catalogIndustries, setCatalogIndustries] = useState(DEFAULT_INDUSTRIES);

  // Step 1 — Personal Information
  const [fullName, setFullName] = useState('');
  const [fullNameTouched, setFullNameTouched] = useState(false);
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [emailDomainCheck, setEmailDomainCheck] = useState({
    checking: false,
    valid: null,
    mxVerified: false,
    message: '',
  });
  const [phoneCountryName, setPhoneCountryName] = useState('India');
  const [phone, setPhone] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [phoneRejectedHint, setPhoneRejectedHint] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Step 2 — Role Selection
  const [selectedRoleKey, setSelectedRoleKey] = useState('company_owner');
  const [userDesignation, setUserDesignation] = useState('');

  // Step 3 — Industry Selection
  const [industryKey, setIndustryKey] = useState('it_software');
  const [customIndustryName, setCustomIndustryName] = useState('');

  // Step 4 — Organization Information
  const [registrationType, setRegistrationType] = useState(urlMode === 'join_company' ? 'join_company' : 'new_company');
  const [manualModeSelected, setManualModeSelected] = useState(false);
  // 4A — Register New Company
  const [companyName, setCompanyName] = useState('');
  const [companySize, setCompanySize] = useState('51-200');
  const [customEmployeeCount, setCustomEmployeeCount] = useState('');
  const [companyCountry, setCompanyCountry] = useState('India');
  const [stateName, setStateName] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [manualCity, setManualCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [address, setAddress] = useState('');
  const [officialEmail, setOfficialEmail] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [website, setWebsite] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [repTitle, setRepTitle] = useState('');

  // Dynamic Dependent Location Lists & Status
  const [statesList, setStatesList] = useState([]);
  const [hasStates, setHasStates] = useState(true);
  const [loadingStates, setLoadingStates] = useState(false);
  const [statesError, setStatesError] = useState('');

  const [districtsList, setDistrictsList] = useState([]);
  const [hasDistricts, setHasDistricts] = useState(true);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [districtsError, setDistrictsError] = useState('');

  const [citiesList, setCitiesList] = useState([]);
  const [loadingCities, setLoadingCities] = useState(false);
  const [citiesError, setCitiesError] = useState('');

  const [pinValidation, setPinValidation] = useState(null);
  const [validatingPin, setValidatingPin] = useState(false);

  // 4B — Join Existing Company
  const [inviteInput, setInviteInput] = useState(urlToken);
  const [verifyingInvite, setVerifyingInvite] = useState(false);
  const [verifiedInvite, setVerifiedInvite] = useState(null);
  const [inviteError, setInviteError] = useState('');
  const [departmentId, setDepartmentId] = useState('');

  const [termsAccepted, setTermsAccepted] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedOutcome, setSubmittedOutcome] = useState(null);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendFeedback, setResendFeedback] = useState(null);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleSuccessResend = async () => {
    const targetEmail = submittedOutcome?.user?.email || email.trim().toLowerCase();
    if (!targetEmail || resendCooldown > 0 || resendingEmail) return;
    try {
      setResendingEmail(true);
      setResendFeedback(null);
      const res = await authAPI.resendVerification(targetEmail);
      const waitSec = Number(res.data?.cooldown_seconds) || 60;
      setResendCooldown(waitSec);
      setResendFeedback({
        ok: true,
        message: res.data?.message || `Verification email sent to ${targetEmail}.`,
      });
      toast.success(res.data?.message || 'Verification email sent.');
    } catch (err) {
      const retry = Number(err.response?.data?.retry_after_seconds);
      if (err.response?.status === 429 && retry > 0) {
        setResendCooldown(retry);
      }
      const msg = err.formattedMessage || 'Failed to send verification email.';
      setResendFeedback({ ok: false, message: msg });
      toast.error(msg);
    } finally {
      setResendingEmail(false);
    }
  };

  useEffect(() => {
    authAPI.getRegistrationCatalog()
      .then((res) => {
        if (Array.isArray(res.data?.roles) && res.data.roles.length) {
          setCatalogRoles(res.data.roles);
        }
        if (Array.isArray(res.data?.industries) && res.data.industries.length) {
          setCatalogIndustries(res.data.industries);
        }
      })
      .catch(() => {
        // Silent fallback to built-in catalog
      });
  }, []);

  const verifyInvitationCode = async (rawTokenValue) => {
    const cleanToken = extractToken(rawTokenValue);
    if (!cleanToken) {
      setInviteError('Please paste an invitation code or secure invitation link.');
      setVerifiedInvite(null);
      return null;
    }
    try {
      setVerifyingInvite(true);
      setInviteError('');
      const res = await invitationsAPI.validate(cleanToken);
      const data = res.data;
      setVerifiedInvite({ ...data, token: cleanToken });
      setRegistrationType('join_company');
      if (data.email && !email) setEmail(data.email);
      if (data.employee_name && !fullName) setFullName(data.employee_name);
      if (data.company_industry) setIndustryKey(data.company_industry);
      if (data.designation && !userDesignation) setUserDesignation(data.designation);
      if (data.department_id) setDepartmentId(String(data.department_id));
      if (data.role === 'hr_manager' && selectedRoleKey === 'company_owner') setSelectedRoleKey('hr_manager');
      else if (data.role === 'employee' && selectedRoleKey === 'company_owner') setSelectedRoleKey('employee');
      return data;
    } catch (err) {
      setVerifiedInvite(null);
      const msg = err.formattedMessage || 'Invalid or expired invitation code.';
      setInviteError(msg);
      return null;
    } finally {
      setVerifyingInvite(false);
    }
  };

  useEffect(() => {
    if (urlToken) {
      setInviteInput(urlToken);
      verifyInvitationCode(urlToken);
    }
  }, [urlToken]);

  // Load states whenever selected Country changes
  useEffect(() => {
    let active = true;
    const loadStates = async () => {
      try {
        setLoadingStates(true);
        setStatesError('');
        const res = await geoAPI.getStates(companyCountry || 'India');
        if (!active) return;
        const nextStates = Array.isArray(res.data?.states) ? res.data.states : [];
        setStatesList(nextStates);
        setHasStates(Boolean(res.data?.has_states ?? nextStates.length > 0));
      } catch (err) {
        if (!active) return;
        setStatesList([]);
        setStatesError(err.formattedMessage || 'Could not load states/regions right now.');
      } finally {
        if (active) setLoadingStates(false);
      }
    };
    loadStates();
    return () => {
      active = false;
    };
  }, [companyCountry]);

  // Debounced postal / PIN code cross-verification when Country, State, District, or PIN changes
  useEffect(() => {
    const cleanPin = (pincode || '').trim();
    if (!cleanPin) {
      setPinValidation(null);
      return undefined;
    }

    if (companyCountry === 'India') {
      if (!/^\d+$/.test(cleanPin)) {
        setPinValidation({
          valid: false,
          verified: false,
          verification_status: 'invalid_format',
          message: 'Indian PIN code must contain only numeric digits (0–9).',
        });
        return undefined;
      }
      if (cleanPin.length < 6) {
        setPinValidation({
          valid: false,
          verified: false,
          verification_status: 'incomplete',
          message: `Enter all 6 digits (${cleanPin.length}/6 entered).`,
        });
        return undefined;
      }
      if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
        setPinValidation({
          valid: false,
          verified: false,
          verification_status: 'invalid_format',
          message: 'Invalid Indian PIN code (cannot start with 0).',
        });
        return undefined;
      }
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        setValidatingPin(true);
        const resolvedCityVal = city === '__manual__' ? manualCity.trim() : city.trim();
        const res = await geoAPI.validatePincode({
          country: companyCountry,
          state: stateName,
          district,
          city: resolvedCityVal,
          pincode: cleanPin,
        });
        if (!cancelled) {
          setPinValidation(res.data);
          setErrors((prev) => ({ ...prev, pincode: '' }));
        }
      } catch (err) {
        if (!cancelled) {
          const payload = err.response?.data;
          if (payload && typeof payload === 'object') {
            setPinValidation(payload);
            setErrors((prev) => ({ ...prev, pincode: payload.message || 'Invalid PIN code.' }));
          } else {
            setPinValidation({
              valid: companyCountry === 'India' ? /^[1-9][0-9]{5}$/.test(cleanPin) : cleanPin.length >= 3,
              verified: false,
              verification_status: 'format_only',
              message: 'PIN format is valid, but postal lookup service is currently unavailable.',
            });
          }
        }
      } finally {
        if (!cancelled) setValidatingPin(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pincode, companyCountry, stateName, district, city, manualCity]);

  const handleCountryChange = (c) => {
    const nextCountry = c?.name || 'India';
    setCompanyCountry(nextCountry);
    setStateName('');
    setDistrict('');
    setCity('');
    setManualCity('');
    setPincode('');
    setDistrictsList([]);
    setCitiesList([]);
    setHasDistricts(true);
    setPinValidation(null);
    setDistrictsError('');
    setCitiesError('');
    setErrors((prev) => ({ ...prev, stateName: '', district: '', city: '', manualCity: '', pincode: '' }));
  };

  const handleStateChange = async (nextState) => {
    setStateName(nextState || '');
    setDistrict('');
    setCity('');
    setManualCity('');
    setDistrictsList([]);
    setCitiesList([]);
    setPinValidation(null);
    setDistrictsError('');
    setCitiesError('');
    setErrors((prev) => ({ ...prev, stateName: '', district: '', city: '', manualCity: '', pincode: '' }));

    if (!nextState) {
      setHasDistricts(true);
      return;
    }

    try {
      setLoadingDistricts(true);
      const res = await geoAPI.getDistricts(companyCountry || 'India', nextState);
      const dists = Array.isArray(res.data?.districts) ? res.data.districts : [];
      const stateHasDists = Boolean(res.data?.has_districts);
      setDistrictsList(dists);
      setHasDistricts(stateHasDists);

      // For international regions without level-2 districts, load region cities directly
      if (!stateHasDists) {
        setLoadingCities(true);
        try {
          const cityRes = await geoAPI.getCities(companyCountry || 'India', nextState, '');
          setCitiesList(Array.isArray(cityRes.data?.cities) ? cityRes.data.cities : []);
        } catch (cErr) {
          setCitiesError(cErr.formattedMessage || 'Could not load cities.');
        } finally {
          setLoadingCities(false);
        }
      }
    } catch (err) {
      setDistrictsError(err.formattedMessage || 'Failed to load districts for selected state.');
      setDistrictsList([]);
    } finally {
      setLoadingDistricts(false);
    }
  };

  const handleDistrictChange = async (nextDist) => {
    setDistrict(nextDist || '');
    setCity('');
    setManualCity('');
    setCitiesList([]);
    setCitiesError('');
    setPinValidation(null);
    setErrors((prev) => ({ ...prev, district: '', city: '', manualCity: '', pincode: '' }));

    if (!nextDist || !stateName) return;

    try {
      setLoadingCities(true);
      const res = await geoAPI.getCities(companyCountry || 'India', stateName, nextDist);
      setCitiesList(Array.isArray(res.data?.cities) ? res.data.cities : []);
    } catch (err) {
      setCitiesError(err.formattedMessage || 'Failed to load cities for selected district.');
      setCitiesList([]);
    } finally {
      setLoadingCities(false);
    }
  };

  const handleCityChange = (nextCity) => {
    setCity(nextCity || '');
    if (nextCity !== '__manual__') {
      setManualCity('');
    }
    setErrors((prev) => ({ ...prev, city: '', manualCity: '' }));
  };

  const handleCompanySizeChange = (nextSize) => {
    setCompanySize(nextSize);
    if (nextSize !== 'custom') {
      setCustomEmployeeCount('');
      setErrors((prev) => ({ ...prev, customEmployeeCount: '' }));
    }
  };

  const liveNameCheck = useMemo(() => {
    if (!fullName) return { valid: false, message: '' };
    return validateFullName(fullName);
  }, [fullName]);

  const liveEmailCheck = useMemo(() => {
    if (!email) return { valid: false, message: '' };
    return validateEmail(email);
  }, [email]);

  useEffect(() => {
    const clean = email.trim();
    if (!clean || !liveEmailCheck.valid) {
      setEmailDomainCheck({ checking: false, valid: null, mxVerified: false, message: '' });
      return undefined;
    }

    let cancelled = false;
    setEmailDomainCheck({ checking: true, valid: null, mxVerified: false, message: '' });

    const timer = setTimeout(async () => {
      try {
        const res = await authAPI.validateEmailDomain(clean);
        if (cancelled) return;
        setEmailDomainCheck({
          checking: false,
          valid: res.data?.valid !== false,
          mxVerified: Boolean(res.data?.mx_verified),
          message: res.data?.message || '',
        });
      } catch (err) {
        if (cancelled) return;
        if (err.response?.status === 400) {
          setEmailDomainCheck({
            checking: false,
            valid: false,
            mxVerified: false,
            message: err.response?.data?.message || err.formattedMessage || 'Email domain does not exist or cannot receive emails.',
          });
        } else {
          setEmailDomainCheck({ checking: false, valid: null, mxVerified: false, message: '' });
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [email, liveEmailCheck.valid]);

  const phoneCountryObj = getCountryByName(phoneCountryName) || { dial: '+91', code: 'IN', name: 'India' };
  const phoneMaxLength = getPhoneMaxLength(phoneCountryObj.code);
  const livePhoneCheck = useMemo(() => {
    if (!phone) return { valid: false, message: '' };
    return validatePhone(phone, phoneCountryObj.dial, phoneCountryObj.code);
  }, [phone, phoneCountryObj.dial, phoneCountryObj.code]);

  const handlePhoneChange = (e) => {
    const raw = e.target.value;
    setPhoneTouched(true);

    if (raw.includes('@') || /[a-zA-Z]/.test(raw)) {
      setPhoneRejectedHint('Email addresses and alphabetic characters are rejected. Enter digits only (0–9).');
    } else if (/\s/.test(raw) || /[^\d]/.test(raw)) {
      setPhoneRejectedHint('Phone number accepts numeric digits only (0–9) — spaces and special characters are not allowed.');
    } else {
      setPhoneRejectedHint('');
    }

    let nextDigits = raw.replace(/\D/g, '');
    const dialDigits = (phoneCountryObj.dial || '').replace(/\D/g, '');
    if (dialDigits && nextDigits.startsWith(dialDigits) && nextDigits.length > phoneMaxLength) {
      nextDigits = nextDigits.slice(dialDigits.length);
      setPhoneRejectedHint(`Country code +${dialDigits} is already selected — duplicate prefix removed.`);
    }

    if (nextDigits.length > phoneMaxLength) {
      nextDigits = nextDigits.slice(0, phoneMaxLength);
      setPhoneRejectedHint(`Maximum length is ${phoneMaxLength} digits for ${phoneCountryObj.name}.`);
    }

    setPhone(nextDigits);
    if (errors.phone) {
      setErrors((prev) => ({ ...prev, phone: '' }));
    }
  };

  const handlePhonePaste = (e) => {
    const pasted = e.clipboardData?.getData('text') || '';
    if (!pasted) return;
    setPhoneTouched(true);

    if (pasted.includes('@') || /[a-zA-Z]/.test(pasted)) {
      e.preventDefault();
      setPhoneRejectedHint('Email addresses and alphabetic characters cannot be pasted into the phone number field.');
      return;
    }

    const dialDigits = (phoneCountryObj.dial || '').replace(/\D/g, '');
    const strippedRaw = pasted.trim();

    // Prevent non-numeric special-only pastes or spaces inside national numbers
    let extractedDigits = strippedRaw.replace(/\D/g, '');
    if (!extractedDigits) {
      e.preventDefault();
      setPhoneRejectedHint('Only numeric digits (0–9) can be pasted into the phone number field.');
      return;
    }

    // If user pasted their full number with matching country code (+919876543210), strip duplicate dial prefix cleanly
    if (
      dialDigits &&
      (strippedRaw.startsWith(`+${dialDigits}`) || (extractedDigits.startsWith(dialDigits) && extractedDigits.length > phoneMaxLength))
    ) {
      e.preventDefault();
      const nationalOnly = extractedDigits.slice(dialDigits.length).slice(0, phoneMaxLength);
      setPhone(nationalOnly);
      setPhoneRejectedHint('');
      if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }));
      return;
    }

    if (/\s/.test(strippedRaw) || /[^\d]/.test(strippedRaw) || extractedDigits.length > phoneMaxLength) {
      e.preventDefault();
      setPhoneRejectedHint(
        /\s/.test(strippedRaw) || /[^\d]/.test(strippedRaw)
          ? 'Spaces and special characters are not allowed. Enter numeric digits only (0–9).'
          : `Maximum length is ${phoneMaxLength} digits for ${phoneCountryObj.name}.`
      );
      if (/^\d+$/.test(strippedRaw) && extractedDigits.length > phoneMaxLength) {
        setPhone(extractedDigits.slice(0, phoneMaxLength));
      }
      return;
    }
  };
  const selectedIndustryObj = useMemo(
    () => catalogIndustries.find((ind) => ind.key === industryKey) || DEFAULT_INDUSTRIES[0],
    [catalogIndustries, industryKey]
  );

  const roleOptions = useMemo(() => {
    const map = new Map();
    DEFAULT_ROLES.forEach((r) => map.set(r.key, r));
    catalogRoles.forEach((r) => {
      if (r?.key && r?.label) map.set(r.key, r);
    });
    const orderedKeys = DEFAULT_ROLES.map((r) => r.key);
    const ordered = [
      ...orderedKeys.map((k) => map.get(k)).filter(Boolean),
      ...Array.from(map.values()).filter((r) => !orderedKeys.includes(r.key)),
    ];
    return ordered.map((r) => ({
      value: r.key,
      label: r.label,
    }));
  }, [catalogRoles]);

  const industryOptions = useMemo(
    () =>
      catalogIndustries.map((ind) => ({
        value: ind.key,
        label: ind.label,
        sublabel: (ind.suggested_designations || [])
          .slice(0, 3)
          .map((d) => d.title)
          .join(', '),
      })),
    [catalogIndustries]
  );

  const companySizeOptions = useMemo(
    () => COMPANY_SIZES.map((sz) => ({ value: sz.key, label: sz.label })),
    []
  );

  const stateOptions = useMemo(
    () =>
      statesList.map((st) => ({
        value: st.name,
        label: st.name,
        badge: st.type === 'Union Territory' ? 'UT' : undefined,
        keywords: st.type,
      })),
    [statesList]
  );

  const districtOptions = useMemo(
    () => districtsList.map((d) => ({ value: d, label: d })),
    [districtsList]
  );

  const cityOptions = useMemo(() => {
    const base = citiesList.map((c) => ({ value: c, label: c }));
    base.push({
      value: '__manual__',
      label: 'Other / Enter Manually',
      sublabel: 'Type city or town manually if missing from list',
    });
    return base;
  }, [citiesList]);

  const departmentOptions = useMemo(() => {
    const depts = Array.isArray(verifiedInvite?.departments) ? verifiedInvite.departments : [];
    return [
      {
        value: '',
        label: verifiedInvite?.department_name
          ? `${verifiedInvite.department_name} (Assigned)`
          : 'No preference / Assigned upon onboarding',
      },
      ...depts.map((d) => ({
        value: String(d.id),
        label: d.name,
        sublabel: d.code ? `Code: ${d.code}` : undefined,
      })),
    ];
  }, [verifiedInvite]);

  const hasMinLen = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumOrSym = /[0-9!@#$%^&*(),.?":{}|<>_\-]/.test(password);
  const pwMatches = password.length > 0 && password === confirmPassword;

  const validateStep = (targetStep) => {
    const nextErrors = {};
    if (targetStep === 1) {
      setFullNameTouched(true);
      const nameChk = validateFullName(fullName);
      if (!nameChk.valid) nextErrors.fullName = nameChk.message;

      setEmailTouched(true);
      const emailChk = validateEmail(email);
      if (!emailChk.valid) {
        nextErrors.email = emailChk.message;
      } else if (emailDomainCheck.valid === false) {
        nextErrors.email = emailDomainCheck.message || 'Please enter an email with an active mail domain.';
      }

      setPhoneTouched(true);
      const phoneChk = validatePhone(phone, phoneCountryObj.dial, phoneCountryObj.code);
      if (!phoneChk.valid) nextErrors.phone = phoneChk.message;

      const pwChk = validatePassword(password);
      if (!pwChk.valid) nextErrors.password = pwChk.message;

      if (!confirmPassword) nextErrors.confirmPassword = 'Please confirm your password';
      else if (password !== confirmPassword) nextErrors.confirmPassword = 'Passwords do not match';
    }

    if (targetStep === 2) {
      if (!selectedRoleKey) nextErrors.selectedRoleKey = 'Please choose your role in the organization';
      if (selectedRoleKey === 'other_custom' && !userDesignation.trim()) {
        nextErrors.userDesignation = 'Please enter your custom designation';
      }
    }

    if (targetStep === 3) {
      if (!industryKey) nextErrors.industryKey = 'Please select an industry';
      if (industryKey === 'other' && !customIndustryName.trim()) {
        nextErrors.customIndustryName = 'Please enter your organization industry name';
      }
    }

    if (targetStep === 4) {
      if (registrationType === 'new_company') {
        if (!companyName.trim() || companyName.trim().length < 2) {
          nextErrors.companyName = 'Company name must be at least 2 characters';
        }
        if (companySize === 'custom') {
          const cleanEmp = customEmployeeCount.trim();
          if (!cleanEmp || !/^\d+$/.test(cleanEmp) || Number(cleanEmp) <= 0) {
            nextErrors.customEmployeeCount = 'Enter a valid positive whole number of employees';
          }
        }
        if (hasStates && !stateName.trim()) {
          nextErrors.stateName = 'State / Union Territory is required';
        }
        if (hasDistricts && !district.trim()) {
          nextErrors.district = 'District is required';
        }
        const resolvedCity = city === '__manual__' ? manualCity.trim() : city.trim();
        if (!resolvedCity || resolvedCity.length < 2) {
          if (city === '__manual__') {
            nextErrors.manualCity = 'Please enter your city or town name';
          } else {
            nextErrors.city = 'City / Town is required';
          }
        }
        const cleanPin = pincode.trim();
        if (!cleanPin) {
          nextErrors.pincode = 'PIN Code is required';
        } else if (companyCountry === 'India') {
          if (!/^\d+$/.test(cleanPin)) {
            nextErrors.pincode = 'Indian PIN code must contain only digits (0–9)';
          } else if (cleanPin.length !== 6) {
            nextErrors.pincode = 'Indian PIN code must be exactly 6 digits';
          } else if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
            nextErrors.pincode = 'Indian PIN code cannot start with 0';
          } else if (pinValidation?.verification_status === 'mismatch') {
            nextErrors.pincode = pinValidation.message || 'PIN code does not match selected state/district';
          }
        } else if (!/^[A-Za-z0-9][A-Za-z0-9\-\s]{1,10}[A-Za-z0-9]$/.test(cleanPin)) {
          nextErrors.pincode = 'Enter a valid postal code';
        }

        const compEmail = officialEmail.trim() || email.trim();
        const emailChk = validateEmail(compEmail);
        if (!emailChk.valid) nextErrors.officialEmail = 'Valid official company email is required';
        if (!(ownerName.trim() || fullName.trim())) {
          nextErrors.ownerName = 'Owner / Authorized representative name is required';
        }
      } else {
        if (!verifiedInvite) {
          nextErrors.inviteInput = inviteError || 'You must verify a valid company invitation code or link before joining.';
        } else if (verifiedInvite.email && email.trim().toLowerCase() !== verifiedInvite.email.toLowerCase()) {
          nextErrors.email = `Work email (${email.trim()}) must match invitation email (${verifiedInvite.email}).`;
        }
      }

      if (!termsAccepted) {
        nextErrors.termsAccepted = 'You must accept the VeriQ Terms of Service and Privacy Policy.';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleNext = async () => {
    if (!validateStep(step)) return;

    if (step === 1 && liveEmailCheck.valid && emailDomainCheck.valid === null) {
      try {
        setEmailDomainCheck({ checking: true, valid: null, mxVerified: false, message: '' });
        const res = await authAPI.validateEmailDomain(email.trim());
        const ok = res.data?.valid !== false;
        setEmailDomainCheck({
          checking: false,
          valid: ok,
          mxVerified: Boolean(res.data?.mx_verified),
          message: res.data?.message || '',
        });
        if (!ok) {
          setErrors((prev) => ({ ...prev, email: res.data?.message || 'Invalid email domain.' }));
          return;
        }
      } catch (err) {
        if (err.response?.status === 400) {
          const msg = err.response?.data?.message || err.formattedMessage || 'Email domain does not exist or cannot receive emails.';
          setEmailDomainCheck({ checking: false, valid: false, mxVerified: false, message: msg });
          setErrors((prev) => ({ ...prev, email: msg }));
          return;
        }
        setEmailDomainCheck({ checking: false, valid: null, mxVerified: false, message: '' });
      }
    }

    if (step === 2 && !manualModeSelected) {
      if (urlMode === 'join_company' || verifiedInvite || selectedRoleKey !== 'company_owner') {
        setRegistrationType('join_company');
      } else {
        setRegistrationType('new_company');
      }
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const handleBack = () => {
    setErrors({});
    setStep((s) => Math.max(1, s - 1));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateStep(4)) return;

    try {
      setSubmitting(true);
      const cleanNationalDigits = phone.replace(/\D/g, '');
      const formattedPhone = `${phoneCountryObj.dial}${cleanNationalDigits}`;

      const payload = {
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: formattedPhone,
        phone_country: phoneCountryObj.code || 'IN',
        password,
        confirm_password: confirmPassword,
        selected_role_key: selectedRoleKey,
        user_designation: userDesignation.trim() || undefined,
        industry_key: industryKey,
        custom_industry_name: industryKey === 'other' ? customIndustryName.trim() : undefined,
        registration_type: registrationType,
        terms_accepted: termsAccepted,
      };

      if (registrationType === 'new_company') {
        const selectedSizeObj = COMPANY_SIZES.find((s) => s.key === companySize);
        const resolvedCity = city === '__manual__' ? manualCity.trim() : city.trim();
        payload.company_name = companyName.trim();
        payload.company_size = companySize === 'custom' ? customEmployeeCount.trim() : companySize;
        payload.company_size_category = selectedSizeObj?.label || companySize;
        if (companySize === 'custom') {
          payload.total_employee_count = Number(customEmployeeCount.trim());
        }
        payload.country = companyCountry;
        payload.state = stateName.trim() || undefined;
        payload.district = district.trim() || undefined;
        payload.city = resolvedCity || undefined;
        payload.pincode = pincode.trim() || undefined;
        payload.address = address.trim() || undefined;
        payload.company_address = address.trim() || undefined;
        payload.official_email = (officialEmail.trim() || email.trim()).toLowerCase();
        payload.contact_number = (contactNumber.trim() || formattedPhone);
        payload.website = website.trim() || undefined;
        payload.owner_name = (ownerName.trim() || fullName.trim());
        payload.owner_email = (ownerEmail.trim() || email.trim()).toLowerCase();
        payload.authorized_rep_title = repTitle.trim() || userDesignation.trim() || undefined;
      } else {
        payload.invitation_token = verifiedInvite?.token || extractToken(inviteInput);
        if (departmentId) payload.department_id = Number(departmentId);
      }

      const result = await registerUniversal(payload);
      if (result.registration_type === 'join_company') {
        toast.success(result.message || 'Account created successfully.');
        navigate('/');
      } else {
        setSubmittedOutcome(result);
        setResendFeedback(null);
        if (result.email_status?.delivered) {
          toast.success(result.message || 'Verification email sent.');
          setResendCooldown(60);
        } else {
          toast.info(result.message || 'Company registration saved; check email delivery status.');
          setResendCooldown(0);
        }
      }
    } catch (err) {
      const msg = err.formattedMessage || 'Registration failed. Please check your details.';
      setErrors({ submit: msg });
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedOutcome) {
    const emailDelivered = Boolean(submittedOutcome.email_status?.delivered);
    const statuses = submittedOutcome.statuses || {
      email: 'Pending',
      company: 'Pending Review',
      workspace: 'Inactive',
    };
    const registeredEmail = submittedOutcome.user?.email || email.trim().toLowerCase();

    return (
      <div className="min-h-screen bg-[#F5F9FF] dark:bg-[#0B132B] flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-lg w-full bg-white dark:bg-[#111D33] border border-[#DCE5F2] dark:border-[#1E2E4A] rounded-3xl p-8 shadow-xl space-y-5 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#138A83]/15 text-[#138A83] dark:text-[#55C7BA] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="space-y-2">
            <h1 className="font-heading text-2xl font-extrabold text-[#172554] dark:text-white">
              Registration Submitted
            </h1>
            <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
              Your company registration request for <strong className="text-[#172554] dark:text-white">{submittedOutcome.company?.name}</strong> has been created under the <strong className="text-[#356AE6]">{selectedIndustryObj.label}</strong> workspace template.
            </p>
          </div>

          {/* Truthful Email Delivery Status Banner */}
          <div
            role="status"
            className={`p-3.5 rounded-2xl border text-left text-xs flex items-start gap-2.5 ${
              emailDelivered
                ? 'bg-[#138A83]/10 border-[#138A83]/30 text-[#0F5132] dark:text-[#55C7BA]'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
            }`}
          >
            {emailDelivered ? (
              <Mail className="w-4 h-4 shrink-0 mt-0.5 text-[#138A83] dark:text-[#55C7BA]" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-300" />
            )}
            <div className="space-y-0.5">
              <div className="font-bold">
                {emailDelivered ? 'Verification Email Dispatched' : 'Email Delivery Attention Required'}
              </div>
              <p className="leading-relaxed">
                {submittedOutcome.email_status?.message ||
                  `Verification email sent to ${registeredEmail}.`}
              </p>
            </div>
          </div>

          {/* Separated Statuses */}
          <div className="grid grid-cols-3 gap-2 text-left text-[11px]">
            <div className="p-2.5 rounded-xl bg-[#EAF3FF] dark:bg-[#171F30] border border-[#DCE5F2] dark:border-[#26354E]">
              <div className="text-[#52627A] dark:text-slate-400">Email Status</div>
              <div className="font-bold text-amber-600 dark:text-amber-300 mt-0.5">{statuses.email}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#EAF3FF] dark:bg-[#171F30] border border-[#DCE5F2] dark:border-[#26354E]">
              <div className="text-[#52627A] dark:text-slate-400">Company Status</div>
              <div className="font-bold text-[#356AE6] dark:text-[#7AA2FF] mt-0.5">{statuses.company}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#EAF3FF] dark:bg-[#171F30] border border-[#DCE5F2] dark:border-[#26354E]">
              <div className="text-[#52627A] dark:text-slate-400">Workspace</div>
              <div className="font-bold text-[#52627A] dark:text-slate-300 mt-0.5">{statuses.workspace}</div>
            </div>
          </div>

          <div className="bg-[#EAF3FF] dark:bg-[#171F30] rounded-2xl p-4 text-left space-y-2.5 text-xs">
            <div className="font-heading font-bold uppercase tracking-wider text-[#356AE6] dark:text-[#7AA2FF]">
              Activation Checklist
            </div>
            <div className="flex items-center gap-2 text-[#172554] dark:text-slate-200">
              <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center font-bold shrink-0">1</span>
              <span><strong>Email Verification Pending:</strong> Open the link emailed to <code>{registeredEmail}</code> or paste your token on the verification page.</span>
            </div>
            <div className="flex items-center gap-2 text-[#172554] dark:text-slate-200">
              <span className="w-5 h-5 rounded-full bg-blue-500/20 text-[#356AE6] dark:text-[#7AA2FF] flex items-center justify-center font-bold shrink-0">2</span>
              <span><strong>Company Approval Pending:</strong> VeriQ Super Admin reviews verified companies before activating your workspace.</span>
            </div>
          </div>

          {resendFeedback && (
            <div
              role="alert"
              className={`p-3 rounded-xl border text-xs font-medium text-left ${
                resendFeedback.ok
                  ? 'bg-[#138A83]/10 border-[#138A83]/30 text-[#138A83] dark:text-[#55C7BA]'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300'
              }`}
            >
              {resendFeedback.message}
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                to={`/verify-email?email=${encodeURIComponent(registeredEmail)}`}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-[#356AE6]/40 bg-[#EAF3FF]/60 dark:bg-[#171F30] text-sm font-bold text-[#356AE6] dark:text-[#7AA2FF] hover:bg-[#EAF3FF] dark:hover:bg-[#1C273A] transition"
              >
                <Mail className="w-4 h-4" />
                Verify Email
              </Link>
              <Link
                to="/login"
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#356AE6] hover:bg-[#2A58C8] text-white text-sm font-bold shadow-md transition"
              >
                Go to Sign In
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <button
              type="button"
              id="resend-verification-btn"
              onClick={handleSuccessResend}
              disabled={resendingEmail || resendCooldown > 0}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] text-xs font-bold text-[#172554] dark:text-slate-200 hover:bg-[#F5F9FF] dark:hover:bg-[#171F30] disabled:opacity-60 disabled:cursor-not-allowed transition"
            >
              {resendingEmail ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Sending Verification Email...
                </>
              ) : resendCooldown > 0 ? (
                <span>Resend Verification Email ({resendCooldown}s)</span>
              ) : (
                <span>Resend Verification Email</span>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F9FF] dark:bg-[#0B132B] text-[#172554] dark:text-[#F5F8FF] flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8 transition-colors">
      {/* Top Bar */}
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between mb-6">
        <Link to="/login" className="inline-flex items-center gap-2.5 group">
          <div className="w-10 h-10 rounded-xl bg-[#356AE6] text-white flex items-center justify-center shadow-md">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <span className="font-heading font-extrabold text-xl tracking-tight text-[#172554] dark:text-white">
              Veri<span className="text-[#138A83] dark:text-[#55C7BA]">Q</span>
            </span>
            <p className="text-[11px] font-medium text-[#52627A] dark:text-slate-400">
              Multi-Industry Workforce Platform
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-xl bg-white dark:bg-[#1C273A] border border-[#DCE5F2] dark:border-[#2A3B58] text-[#52627A] dark:text-slate-300 hover:border-[#356AE6] transition"
            title="Toggle Light / Dark theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Link
            to="/login"
            className="px-4 py-2 rounded-xl bg-white dark:bg-[#1C273A] border border-[#DCE5F2] dark:border-[#2A3B58] text-xs font-bold text-[#356AE6] dark:text-[#7AA2FF] hover:bg-[#EAF3FF] dark:hover:bg-[#23314A] transition"
          >
            Sign In
          </Link>
        </div>
      </div>

      {/* Main Split Card */}
      <div className="max-w-5xl w-full mx-auto bg-white dark:bg-[#111D33] border border-[#DCE5F2] dark:border-[#1E2E4A] rounded-3xl shadow-xl overflow-visible grid grid-cols-1 lg:grid-cols-12">
        {/* Left Branded Sidebar */}
        <aside className="lg:col-span-4 bg-[#EAF3FF] dark:bg-[#171F30] rounded-t-3xl lg:rounded-t-none lg:rounded-l-3xl p-6 sm:p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#DCE5F2] dark:border-[#1E2E4A]">
          <div className="space-y-6">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#356AE6]/15 text-[#356AE6] dark:text-[#7AA2FF] mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                Universal Account Onboarding
              </span>
              <h1 className="font-heading text-2xl font-extrabold text-[#172554] dark:text-white leading-snug">
                Create Your VeriQ Account
              </h1>
              <p className="text-xs text-[#475569] dark:text-slate-300 mt-2 leading-relaxed">
                One entry point for every organization, department lead, HR manager, specialist, and employee across 10+ industries.
              </p>
            </div>

            {/* Vertical Progress Indicator */}
            <nav className="space-y-3" aria-label="Registration Steps">
              {STEPS.map((s) => {
                const isDone = step > s.id;
                const isActive = step === s.id;
                return (
                  <div
                    key={s.id}
                    className={`flex items-center gap-3 p-2.5 rounded-xl transition ${
                      isActive
                        ? 'bg-white dark:bg-[#1C273A] shadow-sm border border-[#356AE6]/30'
                        : 'opacity-80'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                        isDone
                          ? 'bg-[#138A83] text-white'
                          : isActive
                          ? 'bg-[#356AE6] text-white'
                          : 'bg-[#DCE5F2] dark:bg-[#26354E] text-[#52627A] dark:text-slate-400'
                      }`}
                    >
                      {isDone ? <Check className="w-4 h-4" /> : s.id}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#172554] dark:text-white">{s.title}</div>
                      <div className="text-[11px] text-[#52627A] dark:text-slate-400">
                        {isDone ? 'Completed' : isActive ? 'In Progress' : 'Upcoming'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </nav>

            {verifiedInvite && (
              <div className="p-3.5 rounded-2xl bg-[#138A83]/15 border border-[#138A83]/30 text-xs space-y-1">
                <div className="font-bold text-[#138A83] dark:text-[#55C7BA] flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" /> Verified Organization Invite
                </div>
                <div className="font-semibold text-[#172554] dark:text-white">{verifiedInvite.company_name}</div>
                <div className="text-[11px] text-[#475569] dark:text-slate-300">
                  Industry: {verifiedInvite.company_industry_label || verifiedInvite.company_industry}
                </div>
              </div>
            )}
          </div>

          <div className="pt-6 mt-6 border-t border-[#DCE5F2] dark:border-[#26354E] text-[11px] text-[#52627A] dark:text-slate-400 leading-relaxed">
            Privileged system roles cannot be self-granted during registration. Invitations and Super Admin / Company Admin reviews enforce least-privilege isolation.
          </div>
        </aside>

        {/* Right Form Panel */}
        <form onSubmit={handleSubmit} noValidate className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-5">
            {errors.submit && (
              <div role="alert" className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errors.submit}</span>
              </div>
            )}

            {/* STEP 1 — PERSONAL INFORMATION */}
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-heading text-lg font-bold text-[#172554] dark:text-white">
                    Step 1 — Personal Information
                  </h2>
                  <p className="text-xs text-[#52627A] dark:text-slate-400">
                    Provide your verified work contact details and secure account credentials.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2 space-y-1">
                    <label htmlFor="register-full-name" className="block text-xs font-semibold">Full Name <span className="text-rose-500">*</span></label>
                    {(() => {
                      const showNameError = Boolean(
                        errors.fullName ||
                        (fullName && !liveNameCheck.valid && (fullNameTouched || !liveNameCheck.incomplete))
                      );
                      const showNameValid = Boolean(fullName && !errors.fullName && liveNameCheck.valid);
                      const nameErrorMsg = errors.fullName || (showNameError ? liveNameCheck.message : '');
                      return (
                        <>
                          <div className="relative">
                            <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                            <input
                              id="register-full-name"
                              name="full_name"
                              type="text"
                              autoComplete="name"
                              value={fullName}
                              onChange={(e) => {
                                setFullName(e.target.value);
                                if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: '' }));
                              }}
                              onBlur={() => setFullNameTouched(true)}
                              placeholder="e.g. Anushka Sharma"
                              aria-invalid={showNameError}
                              className={`w-full pl-10 pr-9 py-2.5 rounded-xl border bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 ${
                                showNameError
                                  ? 'border-rose-500 focus:ring-rose-500'
                                  : showNameValid
                                  ? 'border-[#138A83] dark:border-[#55C7BA] focus:ring-[#138A83]'
                                  : 'border-[#DCE5F2] dark:border-[#2A3B58] focus:ring-[#356AE6]'
                              }`}
                            />
                            {showNameValid && (
                              <CheckCircle2 className="w-4 h-4 text-[#138A83] dark:text-[#55C7BA] absolute right-3 top-3 pointer-events-none" />
                            )}
                          </div>
                          {showNameError && nameErrorMsg && (
                            <p className="text-xs text-rose-500">{nameErrorMsg}</p>
                          )}
                        </>
                      );
                    })()}
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label htmlFor="register-work-email" className="block text-xs font-semibold">Work Email <span className="text-rose-500">*</span></label>
                    {(() => {
                      const domainError = emailDomainCheck.valid === false ? emailDomainCheck.message : '';
                      const showEmailError = Boolean(
                        errors.email ||
                        domainError ||
                        (emailTouched && email && !liveEmailCheck.valid)
                      );
                      const showEmailChecking = Boolean(email && liveEmailCheck.valid && emailDomainCheck.checking);
                      const showEmailValid = Boolean(
                        email &&
                        !errors.email &&
                        liveEmailCheck.valid &&
                        !emailDomainCheck.checking &&
                        emailDomainCheck.valid === true
                      );
                      const emailErrorMsg = errors.email || domainError || (showEmailError ? liveEmailCheck.message : '');
                      return (
                        <>
                          <div className="relative">
                            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                            <input
                              id="register-work-email"
                              name="work_email"
                              type="email"
                              autoComplete="email"
                              value={email}
                              onChange={(e) => {
                                setEmail(e.target.value);
                                if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                              }}
                              onBlur={() => setEmailTouched(true)}
                              placeholder="you@company.com"
                              aria-invalid={showEmailError}
                              className={`w-full pl-10 pr-9 py-2.5 rounded-xl border bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 ${
                                showEmailError
                                  ? 'border-rose-500 focus:ring-rose-500'
                                  : showEmailValid
                                  ? 'border-[#138A83] dark:border-[#55C7BA] focus:ring-[#138A83]'
                                  : 'border-[#DCE5F2] dark:border-[#2A3B58] focus:ring-[#356AE6]'
                              }`}
                            />
                            {showEmailChecking && (
                              <Loader2 className="w-4 h-4 text-[#356AE6] animate-spin absolute right-3 top-3 pointer-events-none" />
                            )}
                            {showEmailValid && (
                              <CheckCircle2 className="w-4 h-4 text-[#138A83] dark:text-[#55C7BA] absolute right-3 top-3 pointer-events-none" />
                            )}
                          </div>
                          {showEmailError && emailErrorMsg && (
                            <p className="text-xs text-rose-500">{emailErrorMsg}</p>
                          )}
                          {!showEmailError && showEmailChecking && (
                            <p className="text-[11px] text-[#356AE6] dark:text-[#7AA2FF]">Checking email domain mail server…</p>
                          )}
                          {!showEmailError && showEmailValid && (
                            <p className="text-[11px] text-[#138A83] dark:text-[#55C7BA]">
                              {emailDomainCheck.mxVerified ? (emailDomainCheck.message || 'Verified email domain') : 'Email format valid'}
                            </p>
                          )}
                        </>
                      );
                    })()}
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="phone-country-select" className="block text-xs font-semibold">Country Code <span className="text-rose-500">*</span></label>
                    <CountrySelect
                      id="phone-country-select"
                      value={phoneCountryName}
                      onChange={(c) => {
                        setPhoneCountryName(c.name);
                        setPhoneRejectedHint('');
                        if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }));
                      }}
                      showDialCode={true}
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="register-phone-number" className="block text-xs font-semibold">Phone Number <span className="text-rose-500">*</span></label>
                    {(() => {
                      const showPhoneError = Boolean(
                        phoneRejectedHint ||
                        errors.phone ||
                        (phoneTouched && !livePhoneCheck.valid)
                      );
                      const showPhoneValid = Boolean(
                        phone &&
                        !phoneRejectedHint &&
                        !errors.phone &&
                        livePhoneCheck.valid
                      );
                      return (
                        <>
                          <div className="relative flex">
                            <span
                              aria-label={`Country calling code ${phoneCountryObj.dial}`}
                              className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-[#DCE5F2] dark:border-[#2A3B58] bg-[#EAF3FF] dark:bg-[#1C273A] text-xs font-mono font-bold text-[#172554] dark:text-[#F5F8FF] select-none"
                            >
                              {phoneCountryObj.dial}
                            </span>
                            <div className="relative flex-1">
                              <input
                                id="register-phone-number"
                                name="phone_national"
                                type="tel"
                                inputMode="numeric"
                                autoComplete="tel-national"
                                pattern="[0-9]*"
                                maxLength={phoneMaxLength}
                                value={phone}
                                onChange={handlePhoneChange}
                                onPaste={handlePhonePaste}
                                onBlur={() => setPhoneTouched(true)}
                                aria-invalid={showPhoneError}
                                placeholder="Enter phone number"
                                className={`w-full pl-3.5 pr-9 py-2.5 rounded-r-xl border bg-white dark:bg-[#171F30] text-sm font-mono focus:outline-none focus:ring-2 transition ${
                                  showPhoneError
                                    ? 'border-rose-500 focus:ring-rose-500/25'
                                    : showPhoneValid
                                    ? 'border-[#138A83] ring-1 ring-[#138A83]/25 focus:ring-[#138A83]/30'
                                    : 'border-[#DCE5F2] dark:border-[#2A3B58] focus:ring-[#356AE6]'
                                }`}
                              />
                              {showPhoneValid && (
                                <CheckCircle2
                                  aria-hidden="true"
                                  className="w-4 h-4 text-[#138A83] dark:text-[#55C7BA] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                                />
                              )}
                            </div>
                          </div>
                          {showPhoneError && (
                            <p id="phone-validation-error" className="text-xs text-rose-500">
                              {phoneRejectedHint || errors.phone || livePhoneCheck.message || 'Phone number is required'}
                            </p>
                          )}
                          {showPhoneValid && (
                            <p id="phone-validation-success" className="text-[11px] font-medium text-[#138A83] dark:text-[#55C7BA]">
                              Valid {phoneCountryObj.name} phone number ({phoneCountryObj.dial} {phone})
                            </p>
                          )}
                        </>
                      );
                    })()}
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold">Password <span className="text-rose-500">*</span></label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create strong password"
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                      />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3 text-slate-400">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {errors.password && <p className="text-xs text-rose-500">{errors.password}</p>}
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold">Confirm Password <span className="text-rose-500">*</span></label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type={showConfirm ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                      />
                      <button type="button" onClick={() => setShowConfirm(!showConfirm)} className="absolute right-3 top-3 text-slate-400">
                        {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {errors.confirmPassword && <p className="text-xs text-rose-500">{errors.confirmPassword}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                  {[
                    ['8+ chars', hasMinLen],
                    ['Uppercase', hasUpper],
                    ['Lowercase', hasLower],
                    ['Number/Sym', hasNumOrSym],
                    ['Match', pwMatches],
                  ].map(([lbl, ok]) => (
                    <div key={lbl} className={`px-2.5 py-1.5 rounded-lg border text-center font-medium ${ok ? 'bg-[#138A83]/15 border-[#138A83]/40 text-[#138A83] dark:text-[#55C7BA]' : 'border-[#DCE5F2] dark:border-[#26354E] text-slate-400'}`}>
                      {lbl}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 2 — ROLE SELECTION */}
            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-heading text-lg font-bold text-[#172554] dark:text-white">
                    Step 2 — Role Selection
                  </h2>
                  <p className="text-xs text-[#52627A] dark:text-slate-400">
                    What best describes your role in the organization?
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="role-searchable-select" className="block text-xs font-semibold">
                    What best describes your role in the organization? <span className="text-rose-500">*</span>
                  </label>
                  <SearchableSelect
                    id="role-searchable-select"
                    options={roleOptions}
                    value={selectedRoleKey}
                    customValue={selectedRoleKey === 'other_custom' ? userDesignation : ''}
                    allowCustom={true}
                    customValueKey="other_custom"
                    customOptionPrefix="+ Add custom designation:"
                    placeholder="Select your role or search..."
                    searchPlaceholder="Search or type your designation..."
                    noResultsText="No matching role found"
                    icon={Briefcase}
                    error={errors.selectedRoleKey}
                    onChange={(nextKey) => {
                      setSelectedRoleKey(nextKey);
                      setManualModeSelected(false);
                      if (urlMode !== 'join_company' && !verifiedInvite) {
                        setRegistrationType(nextKey === 'company_owner' ? 'new_company' : 'join_company');
                      }
                      if (nextKey !== 'other_custom' && selectedRoleKey === 'other_custom') {
                        setUserDesignation('');
                      }
                      setErrors((prev) => ({
                        ...prev,
                        selectedRoleKey: '',
                        userDesignation: '',
                      }));
                    }}
                    onSelectCustom={(customText) => {
                      setSelectedRoleKey('other_custom');
                      setManualModeSelected(false);
                      if (urlMode !== 'join_company' && !verifiedInvite) {
                        setRegistrationType('join_company');
                      }
                      setUserDesignation(customText);
                      setErrors((prev) => ({
                        ...prev,
                        selectedRoleKey: '',
                        userDesignation: '',
                      }));
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="designation-input" className="block text-xs font-semibold">
                    {selectedRoleKey === 'other_custom' ? (
                      <>Enter Your Designation <span className="text-rose-500">*</span></>
                    ) : (
                      'Specific Designation (Optional — or refine after choosing Industry)'
                    )}
                  </label>
                  <input
                    id="designation-input"
                    type="text"
                    value={userDesignation}
                    onChange={(e) => {
                      setUserDesignation(e.target.value);
                      if (errors.userDesignation) {
                        setErrors((prev) => ({ ...prev, userDesignation: '' }));
                      }
                    }}
                    placeholder="e.g. Nursing Supervisor, Store Manager, Project Manager, Warehouse Manager"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                  />
                  {errors.userDesignation && <p className="text-xs text-rose-500">{errors.userDesignation}</p>}
                  {selectedRoleKey === 'other_custom' && userDesignation.trim() && (
                    <p className="text-[11px] font-medium text-[#138A83] dark:text-[#55C7BA]">
                      Custom designation saved: <strong>{userDesignation.trim()}</strong> (Job title only — backend assigns verified system permissions)
                    </p>
                  )}
                </div>

                <div className="p-3.5 rounded-xl bg-[#EAF3FF] dark:bg-[#171F30] border border-[#356AE6]/25 text-xs text-[#172554] dark:text-slate-200 leading-relaxed">
                  <strong>Security & RBAC Notice:</strong> Selecting a custom designation or management role describes your job function. Actual system permissions are assigned only through verified new-company ownership or authorized Company Admin invitation & role mapping.
                </div>
              </div>
            )}

            {/* STEP 3 — INDUSTRY SELECTION */}
            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-heading text-lg font-bold text-[#172554] dark:text-white">
                    Step 3 — Industry Selection
                  </h2>
                  <p className="text-xs text-[#52627A] dark:text-slate-400">
                    Which industry does your organization belong to?
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="industry-searchable-select" className="block text-xs font-semibold">
                    Which industry does your organization belong to? <span className="text-rose-500">*</span>
                  </label>
                  <SearchableSelect
                    id="industry-searchable-select"
                    options={industryOptions}
                    value={industryKey}
                    customValue={industryKey === 'other' ? customIndustryName : ''}
                    allowCustom={true}
                    customValueKey="other"
                    customOptionPrefix="+ Add custom industry:"
                    placeholder="Select your industry..."
                    searchPlaceholder="Search or type your industry..."
                    noResultsText="No matching industry found"
                    icon={Layers}
                    error={errors.industryKey}
                    onChange={(nextKey) => {
                      setIndustryKey(nextKey);
                      if (nextKey !== 'other') {
                        setCustomIndustryName('');
                      }
                      setErrors((prev) => ({
                        ...prev,
                        industryKey: '',
                        customIndustryName: '',
                      }));
                    }}
                    onSelectCustom={(customText) => {
                      setIndustryKey('other');
                      setCustomIndustryName(customText);
                      setErrors((prev) => ({
                        ...prev,
                        industryKey: '',
                        customIndustryName: '',
                      }));
                    }}
                  />
                </div>

                {industryKey === 'other' && (
                  <div className="space-y-1">
                    <label htmlFor="custom-industry-input" className="block text-xs font-semibold">
                      Enter Industry Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="custom-industry-input"
                      type="text"
                      value={customIndustryName}
                      onChange={(e) => setCustomIndustryName(e.target.value)}
                      placeholder="e.g. Telecommunications, Media & Publishing, Renewable Energy"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                    />
                    {errors.customIndustryName && <p className="text-xs text-rose-500">{errors.customIndustryName}</p>}
                  </div>
                )}

                {/* Dynamic Industry Designation Suggestions */}
                <div className="p-3.5 rounded-xl bg-[#EAF3FF] dark:bg-[#171F30] border border-[#DCE5F2] dark:border-[#26354E] space-y-2">
                  <div className="text-xs font-bold text-[#172554] dark:text-white">
                    Suggested Designations for {selectedIndustryObj.label} (optional quick fill)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(selectedIndustryObj.suggested_designations || []).map((d) => {
                      const chosen = userDesignation === d.title;
                      return (
                        <button
                          type="button"
                          key={d.title}
                          onClick={() => setUserDesignation(d.title)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                            chosen
                              ? 'bg-[#138A83] text-white border-[#138A83]'
                              : 'bg-white dark:bg-[#1C273A] text-[#172554] dark:text-slate-200 border-[#DCE5F2] dark:border-[#2A3B58] hover:border-[#356AE6]'
                          }`}
                        >
                          {d.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4 — ORGANIZATION INFORMATION */}
            {step === 4 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-heading text-lg font-bold text-[#172554] dark:text-white">
                    Step 4 — Organization Information
                  </h2>
                  <p className="text-xs text-[#52627A] dark:text-slate-400">
                    Are you registering a new company or joining an existing organization?
                  </p>
                </div>

                {/* Mode Switcher */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setRegistrationType('new_company');
                      setManualModeSelected(true);
                    }}
                    className={`p-3.5 rounded-2xl border text-left transition ${
                      registrationType === 'new_company'
                        ? 'bg-[#356AE6]/10 border-[#356AE6] ring-1 ring-[#356AE6]'
                        : 'bg-white dark:bg-[#171F30] border-[#DCE5F2] dark:border-[#2A3B58]'
                    }`}
                  >
                    <div className="font-heading font-bold text-xs flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-[#356AE6]" />
                      A. Register a New Company
                    </div>
                    <p className="text-[11px] text-[#52627A] dark:text-slate-400 mt-1">
                      Submit a new organization for email verification and Super Admin approval.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRegistrationType('join_company');
                      setManualModeSelected(true);
                    }}
                    className={`p-3.5 rounded-2xl border text-left transition ${
                      registrationType === 'join_company'
                        ? 'bg-[#138A83]/10 border-[#138A83] ring-1 ring-[#138A83]'
                        : 'bg-white dark:bg-[#171F30] border-[#DCE5F2] dark:border-[#2A3B58]'
                    }`}
                  >
                    <div className="font-heading font-bold text-xs flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-[#138A83]" />
                      B. Join an Existing Company
                    </div>
                    <p className="text-[11px] text-[#52627A] dark:text-slate-400 mt-1">
                      Requires a valid Company Invitation Code or secure invitation link.
                    </p>
                  </button>
                </div>

                {registrationType === 'join_company' && selectedRoleKey !== 'company_owner' && (
                  <div className="p-3 rounded-xl bg-[#EAF3FF] dark:bg-[#171F30] border border-[#138A83]/30 text-xs text-[#172554] dark:text-slate-200">
                    Joining as <strong>{roleOptions.find((r) => r.value === selectedRoleKey)?.label || userDesignation || 'Staff Member'}</strong> — just enter your company invitation code or link below. Company details like <strong>Company Size</strong>, address, and PIN code are not required when joining an existing organization.
                  </div>
                )}

                {registrationType === 'new_company' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {/* Row 1: Company Name | Industry */}
                    <div className="space-y-1">
                      <label htmlFor="company-name-input" className="block text-xs font-semibold">
                        Company Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="company-name-input"
                        type="text"
                        value={companyName}
                        onChange={(e) => {
                          setCompanyName(e.target.value);
                          if (errors.companyName) setErrors((p) => ({ ...p, companyName: '' }));
                        }}
                        placeholder="e.g. ABC Technologies Pvt. Ltd."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                      />
                      {errors.companyName && <p className="text-xs text-rose-500">{errors.companyName}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold">Industry</label>
                      <input
                        type="text"
                        readOnly
                        value={industryKey === 'other' && customIndustryName ? customIndustryName : selectedIndustryObj.label}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-[#F5F9FF] dark:bg-[#0B132B] text-sm font-semibold text-[#172554] dark:text-slate-200"
                      />
                    </div>

                    {/* Row 2: Company Size | Custom Employee Count (conditional) */}
                    <div className={`space-y-1 ${companySize === 'custom' ? '' : 'sm:col-span-2'}`}>
                      <label htmlFor="company-size-select" className="block text-xs font-semibold">
                        Company Size <span className="text-rose-500">*</span>
                      </label>
                      <SearchableSelect
                        id="company-size-select"
                        options={companySizeOptions}
                        value={companySize}
                        onChange={handleCompanySizeChange}
                        placeholder="Select company size..."
                        searchPlaceholder="Search company size..."
                        noResultsText="No matching size found"
                        icon={Users}
                        searchable={true}
                      />
                    </div>

                    {companySize === 'custom' && (
                      <div className="space-y-1">
                        <label htmlFor="custom-employee-count" className="block text-xs font-semibold">
                          Enter Total Number of Employees <span className="text-rose-500">*</span>
                        </label>
                        <input
                          id="custom-employee-count"
                          type="text"
                          inputMode="numeric"
                          value={customEmployeeCount}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCustomEmployeeCount(val);
                            if (val && (!/^\d+$/.test(val) || Number(val) <= 0)) {
                              setErrors((p) => ({
                                ...p,
                                customEmployeeCount: 'Accepts only positive whole numbers (no decimals, 0, or negatives)',
                              }));
                            } else {
                              setErrors((p) => ({ ...p, customEmployeeCount: '' }));
                            }
                          }}
                          placeholder="e.g. 3500"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                        />
                        {errors.customEmployeeCount && (
                          <p className="text-xs text-rose-500">{errors.customEmployeeCount}</p>
                        )}
                      </div>
                    )}

                    {/* Row 3: Country | State */}
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold">
                        Country <span className="text-rose-500">*</span>
                      </label>
                      <CountrySelect
                        value={companyCountry}
                        onChange={handleCountryChange}
                        showDialCode={false}
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="state-searchable-select" className="block text-xs font-semibold">
                        State / Union Territory {hasStates && <span className="text-rose-500">*</span>}
                      </label>
                      <SearchableSelect
                        id="state-searchable-select"
                        options={stateOptions}
                        value={stateName}
                        onChange={handleStateChange}
                        onClear={() => handleStateChange('')}
                        clearable={true}
                        loading={loadingStates}
                        placeholder={
                          loadingStates
                            ? 'Loading states...'
                            : hasStates
                            ? 'Select state or UT...'
                            : 'Not applicable for country'
                        }
                        searchPlaceholder="Search state or union territory..."
                        noResultsText="No state found"
                        icon={MapPin}
                        disabled={loadingStates || !hasStates}
                        error={errors.stateName || statesError}
                      />
                    </div>

                    {/* Row 4: District | City */}
                    <div className="space-y-1">
                      <label htmlFor="district-searchable-select" className="block text-xs font-semibold">
                        District {hasDistricts && <span className="text-rose-500">*</span>}
                      </label>
                      <SearchableSelect
                        id="district-searchable-select"
                        options={districtOptions}
                        value={district}
                        onChange={handleDistrictChange}
                        onClear={() => handleDistrictChange('')}
                        clearable={true}
                        loading={loadingDistricts}
                        disabled={!stateName || loadingDistricts || !hasDistricts}
                        placeholder={
                          !stateName
                            ? 'Select a state first...'
                            : loadingDistricts
                            ? 'Loading districts...'
                            : hasDistricts
                            ? 'Select district...'
                            : 'District not listed for region'
                        }
                        searchPlaceholder="Search district..."
                        noResultsText="No district found"
                        icon={MapPin}
                        error={errors.district || districtsError}
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="city-searchable-select" className="block text-xs font-semibold">
                        City / Town <span className="text-rose-500">*</span>
                      </label>
                      <SearchableSelect
                        id="city-searchable-select"
                        options={cityOptions}
                        value={city}
                        onChange={handleCityChange}
                        onClear={() => handleCityChange('')}
                        clearable={true}
                        loading={loadingCities}
                        disabled={!stateName || (hasDistricts && !district) || loadingCities}
                        placeholder={
                          !stateName
                            ? 'Select state first...'
                            : hasDistricts && !district
                            ? 'Select district first...'
                            : loadingCities
                            ? 'Loading cities...'
                            : 'Select city or town...'
                        }
                        searchPlaceholder="Search city or town..."
                        noResultsText="No matching city found — select Other / Enter Manually below"
                        icon={Building2}
                        error={errors.city || citiesError}
                      />
                      {city === '__manual__' && (
                        <div className="pt-1.5 space-y-1">
                          <input
                            id="manual-city-input"
                            type="text"
                            value={manualCity}
                            onChange={(e) => {
                              setManualCity(e.target.value);
                              if (errors.manualCity) setErrors((p) => ({ ...p, manualCity: '' }));
                            }}
                            placeholder="Enter city or town name manually"
                            className="w-full px-3.5 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                          />
                          {errors.manualCity && <p className="text-xs text-rose-500">{errors.manualCity}</p>}
                        </div>
                      )}
                    </div>

                    {/* Row 5: PIN Code | Company Contact Number */}
                    <div className="space-y-1">
                      <label htmlFor="pincode-input" className="block text-xs font-semibold">
                        PIN Code <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <Hash className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                        <input
                          id="pincode-input"
                          type="text"
                          inputMode={companyCountry === 'India' ? 'numeric' : 'text'}
                          maxLength={companyCountry === 'India' ? 6 : 12}
                          value={pincode}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPincode(val);
                            if (errors.pincode) setErrors((p) => ({ ...p, pincode: '' }));
                          }}
                          placeholder={companyCountry === 'India' ? 'e.g. 263139 (6 digits)' : 'Postal / ZIP Code'}
                          className={`w-full pl-9 pr-8 py-2.5 rounded-xl border bg-white dark:bg-[#171F30] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#356AE6] ${
                            errors.pincode || pinValidation?.verification_status === 'mismatch'
                              ? 'border-rose-500'
                              : pinValidation?.verified
                              ? 'border-[#138A83]'
                              : 'border-[#DCE5F2] dark:border-[#2A3B58]'
                          }`}
                        />
                        {validatingPin && (
                          <Loader2 className="w-4 h-4 animate-spin text-[#356AE6] absolute right-2.5 top-3" />
                        )}
                      </div>
                      {(errors.pincode || (pinValidation && !validatingPin)) && (
                        <p
                          className={`text-[11px] font-medium ${
                            errors.pincode || pinValidation?.verification_status === 'mismatch' || pinValidation?.verification_status === 'invalid_format' || pinValidation?.verification_status === 'incomplete'
                              ? 'text-rose-500'
                              : pinValidation?.verified
                              ? 'text-[#138A83] dark:text-[#55C7BA]'
                              : 'text-amber-600 dark:text-amber-300'
                          }`}
                        >
                          {errors.pincode || pinValidation?.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="company-contact-input" className="block text-xs font-semibold">
                        Company Contact Number
                      </label>
                      <input
                        id="company-contact-input"
                        type="tel"
                        value={contactNumber}
                        onChange={(e) => setContactNumber(e.target.value)}
                        placeholder={phone || '+919876543210'}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                      />
                    </div>

                    {/* Row 6: Company Address (full width) */}
                    <div className="sm:col-span-2 space-y-1">
                      <label htmlFor="company-address-input" className="block text-xs font-semibold">
                        Company Address
                      </label>
                      <input
                        id="company-address-input"
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Street / Business Park / Building / Floor"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                      />
                    </div>

                    {/* Row 7: Official Company Email | Website */}
                    <div className="space-y-1">
                      <label htmlFor="official-company-email" className="block text-xs font-semibold">
                        Official Company Email <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="official-company-email"
                        type="email"
                        value={officialEmail}
                        onChange={(e) => setOfficialEmail(e.target.value)}
                        placeholder={email || 'info@company.com'}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                      />
                      {errors.officialEmail && <p className="text-xs text-rose-500">{errors.officialEmail}</p>}
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="company-website-input" className="block text-xs font-semibold">
                        Website (optional)
                      </label>
                      <div className="relative">
                        <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                        <input
                          id="company-website-input"
                          type="url"
                          value={website}
                          onChange={(e) => setWebsite(e.target.value)}
                          placeholder="https://company.com"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                        />
                      </div>
                    </div>

                    {/* Row 8: Owner / Authorized Representative | Representative Title */}
                    <div className="space-y-1">
                      <label htmlFor="owner-name-input" className="block text-xs font-semibold">
                        Owner / Authorized Representative <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="owner-name-input"
                        type="text"
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        placeholder={fullName || 'Authorized Representative Name'}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                      />
                      {errors.ownerName && <p className="text-xs text-rose-500">{errors.ownerName}</p>}
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="rep-title-input" className="block text-xs font-semibold">
                        Representative Title
                      </label>
                      <input
                        id="rep-title-input"
                        type="text"
                        value={repTitle}
                        onChange={(e) => setRepTitle(e.target.value)}
                        placeholder={userDesignation || 'Founder / Director'}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                      />
                    </div>

                    {/* Row 9: Owner / Representative Email */}
                    <div className="sm:col-span-2 space-y-1">
                      <label htmlFor="owner-email-input" className="block text-xs font-semibold">
                        Owner / Representative Email
                      </label>
                      <input
                        id="owner-email-input"
                        type="email"
                        value={ownerEmail}
                        onChange={(e) => setOwnerEmail(e.target.value)}
                        placeholder={email || 'owner@company.com'}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold">Company Invitation Code or Secure Invitation Link <span className="text-rose-500">*</span></label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={inviteInput}
                          onChange={(e) => setInviteInput(e.target.value)}
                          placeholder="Paste invitation token or full https://.../accept-invitation?token=... link"
                          className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => verifyInvitationCode(inviteInput)}
                          disabled={verifyingInvite}
                          className="px-4 py-2.5 rounded-xl bg-[#138A83] hover:bg-[#0F716B] text-white text-xs font-bold shrink-0 disabled:opacity-60"
                        >
                          {verifyingInvite ? 'Verifying...' : 'Verify Invite'}
                        </button>
                      </div>
                      {(inviteError || errors.inviteInput) && (
                        <p className="text-xs text-rose-500 font-medium">{inviteError || errors.inviteInput}</p>
                      )}
                    </div>

                    {verifiedInvite ? (
                      <div className="p-4 rounded-2xl bg-[#EAF3FF] dark:bg-[#171F30] border border-[#138A83]/40 space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-heading font-bold text-[#138A83] dark:text-[#55C7BA] flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4" /> Company Membership Confirmed
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#356AE6]/15 text-[#356AE6] dark:text-[#7AA2FF] font-mono text-[10px] font-bold uppercase">
                            Invited Role: {verifiedInvite.role}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <div className="text-[11px] text-[#52627A] dark:text-slate-400">Company Name</div>
                            <div className="font-bold text-sm">{verifiedInvite.company_name}</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-[#52627A] dark:text-slate-400">Organization Email (Must Match)</div>
                            <div className="font-mono font-bold">{verifiedInvite.email}</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-[#52627A] dark:text-slate-400">Selected Designation</div>
                            <input
                              type="text"
                              value={userDesignation}
                              onChange={(e) => setUserDesignation(e.target.value)}
                              placeholder={verifiedInvite.designation || 'Your role designation'}
                              className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#111D33] text-xs"
                            />
                          </div>
                          <div>
                            <div className="text-[11px] text-[#52627A] dark:text-slate-400 mb-1">Department</div>
                            {Array.isArray(verifiedInvite.departments) && verifiedInvite.departments.length > 0 ? (
                              <SearchableSelect
                                id="invite-department-select"
                                options={departmentOptions}
                                value={departmentId}
                                onChange={(val) => setDepartmentId(val)}
                                placeholder={verifiedInvite.department_name || 'Select department (if applicable)'}
                                searchPlaceholder="Search department..."
                                noResultsText="No matching department found"
                                icon={Building2}
                              />
                            ) : (
                              <div className="mt-1 font-semibold">{verifiedInvite.department_name || 'Assigned upon onboarding'}</div>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-800 dark:text-amber-300">
                        Security policy: Employees and managers cannot join an organization by typing its name alone. Request an invitation link or code from your Company Admin or HR Manager.
                      </div>
                    )}
                  </div>
                )}

                {/* Terms & Privacy Policy */}
                <label className="flex items-start gap-2.5 pt-2 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-[#DCE5F2] text-[#356AE6] focus:ring-[#356AE6]"
                  />
                  <span className="text-[#475569] dark:text-slate-300 leading-relaxed">
                    I agree to the VeriQ <strong>Terms of Service</strong> and <strong>Privacy Policy</strong>, and acknowledge that privileged permissions require authorized verification and approval.
                  </span>
                </label>
                {errors.termsAccepted && <p className="text-xs text-rose-500">{errors.termsAccepted}</p>}
              </div>
            )}
          </div>

          {/* Step Footer Navigation */}
          <div className="pt-4 border-t border-[#DCE5F2] dark:border-[#1E2E4A] flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] text-xs font-bold hover:bg-[#EAF3FF] dark:hover:bg-[#171F30] transition"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52627A] dark:text-slate-400 hover:text-[#356AE6]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </Link>
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#356AE6] hover:bg-[#2A58C8] text-white text-xs font-bold shadow-md transition"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#138A83] hover:bg-[#0F716B] text-white text-xs font-bold shadow-md disabled:opacity-60 transition"
              >
                {submitting ? 'Creating Account...' : 'Create VeriQ Account'}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
