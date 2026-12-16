import React, { useState, useMemo } from 'react';
import { Building2, Users, MapPin, Hash, Globe, Loader2, CheckCircle2 } from 'lucide-react';
import CountrySelect from '../ui/CountrySelect';
import SearchableSelect from '../ui/SearchableSelect';
import { validateCompanyName } from '../../utils/validators';

export default function CompanyOwnerOrganizationForm({
  companyName,
  setCompanyName,
  industryLabel,
  companySize,
  companySizeOptions,
  handleCompanySizeChange,
  customEmployeeCount,
  setCustomEmployeeCount,
  companyCountry,
  handleCountryChange,
  stateName,
  stateOptions,
  handleStateChange,
  loadingStates,
  hasStates,
  statesError,
  district,
  districtOptions,
  handleDistrictChange,
  loadingDistricts,
  hasDistricts,
  districtsError,
  city,
  cityOptions,
  handleCityChange,
  loadingCities,
  citiesError,
  manualCity,
  setManualCity,
  pincode,
  setPincode,
  pinValidation,
  validatingPin,
  contactNumber,
  setContactNumber,
  userPhone,
  address,
  setAddress,
  officialEmail,
  setOfficialEmail,
  userEmail,
  website,
  setWebsite,
  ownerName,
  setOwnerName,
  userFullName,
  repTitle,
  setRepTitle,
  userDesignation,
  ownerEmail,
  setOwnerEmail,
  errors,
  setErrors,
}) {
  const [companyNameTouched, setCompanyNameTouched] = useState(false);
  const liveCompanyCheck = useMemo(() => {
    if (!companyName) return { valid: false, incomplete: true, message: '' };
    return validateCompanyName(companyName);
  }, [companyName]);
  const showCompanyError = Boolean(
    errors.companyName ||
    (companyName && !liveCompanyCheck.valid && (companyNameTouched || !liveCompanyCheck.incomplete))
  );
  const showCompanyValid = Boolean(companyName && !errors.companyName && liveCompanyCheck.valid);
  const companyErrorMsg = errors.companyName || (showCompanyError ? liveCompanyCheck.message : '');

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5" data-testid="company-owner-org-form">
      {/* Row 1: Company Name | Industry */}
      <div className="space-y-1">
        <label htmlFor="company-name-input" className="block text-xs font-semibold">
          Company Name <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <input
            id="company-name-input"
            name="veriq_org_name"
            type="text"
            autoComplete="off"
            value={companyName}
            onChange={(e) => {
              setCompanyName(e.target.value);
              if (errors.companyName) setErrors((p) => ({ ...p, companyName: '' }));
            }}
            onBlur={() => setCompanyNameTouched(true)}
            aria-invalid={showCompanyError}
            placeholder="Enter company name"
            className={`w-full pl-3.5 pr-9 py-2.5 rounded-xl border bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 ${
              showCompanyError
                ? 'border-rose-500 focus:ring-rose-500'
                : showCompanyValid
                ? 'border-[#138A83] dark:border-[#55C7BA] focus:ring-[#138A83]'
                : 'border-[#DCE5F2] dark:border-[#2A3B58] focus:ring-[#356AE6]'
            }`}
          />
          {showCompanyValid && (
            <CheckCircle2 className="w-4 h-4 text-[#138A83] dark:text-[#55C7BA] absolute right-3 top-3 pointer-events-none" />
          )}
        </div>
        {showCompanyError && companyErrorMsg && <p className="text-xs text-rose-500">{companyErrorMsg}</p>}
      </div>

      <div className="space-y-1">
        <label className="block text-xs font-semibold">Industry</label>
        <input
          type="text"
          readOnly
          value={industryLabel}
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
            placeholder="Enter total number of employees"
            autoComplete="off"
            name="veriq_org_emp_count"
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
              : 'Not applicable for country'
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
              placeholder="Enter city or town name"
              autoComplete="off"
              name="veriq_org_manual_city"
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
            name="veriq_org_pincode"
            type="text"
            autoComplete="off"
            inputMode={companyCountry === 'India' ? 'numeric' : 'text'}
            maxLength={companyCountry === 'India' ? 6 : 12}
            value={pincode}
            onChange={(e) => {
              const rawVal = e.target.value;
              const nextVal = companyCountry === 'India' ? rawVal.replace(/\D/g, '').slice(0, 6) : rawVal;
              setPincode(nextVal);
              if (errors.pincode) setErrors((p) => ({ ...p, pincode: '' }));
            }}
            placeholder={companyCountry === 'India' ? 'Enter 6-digit PIN code' : 'Enter postal code'}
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
          name="veriq_org_contact_ref"
          type="tel"
          inputMode="numeric"
          autoComplete="new-password"
          maxLength={15}
          value={contactNumber}
          onChange={(e) => {
            const digitsOnly = e.target.value.replace(/[^\d+]/g, '');
            setContactNumber(digitsOnly);
            if (errors.contactNumber) setErrors((p) => ({ ...p, contactNumber: '' }));
          }}
          placeholder="Enter company contact number"
          className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
        />
        {errors.contactNumber && <p className="text-xs text-rose-500">{errors.contactNumber}</p>}
      </div>

      {/* Row 6: Company Address */}
      <div className="sm:col-span-2 space-y-1">
        <label htmlFor="company-address-input" className="block text-xs font-semibold">
          Company Address
        </label>
        <input
          id="company-address-input"
          name="veriq_org_addr_ref"
          type="text"
          autoComplete="off"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Enter registered company address"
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
          name="veriq_org_mail_ref"
          type="email"
          autoComplete="new-password"
          value={officialEmail}
          onChange={(e) => {
            setOfficialEmail(e.target.value);
            if (errors.officialEmail) setErrors((p) => ({ ...p, officialEmail: '' }));
          }}
          placeholder="Enter official company email"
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
            name="veriq_org_site_ref"
            type="url"
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="Enter website URL (optional)"
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
          />
        </div>
      </div>

      {/* Row 8: Owner / Authorized Representative | Representative Designation */}
      <div className="space-y-1">
        <label htmlFor="owner-name-input" className="block text-xs font-semibold">
          Owner / Authorized Representative <span className="text-rose-500">*</span>
        </label>
        <input
          id="owner-name-input"
          name="veriq_org_owner_ref"
          type="text"
          autoComplete="off"
          value={ownerName}
          onChange={(e) => {
            setOwnerName(e.target.value);
            if (errors.ownerName) setErrors((p) => ({ ...p, ownerName: '' }));
          }}
          placeholder="Enter owner or representative name"
          className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
        />
        {errors.ownerName && <p className="text-xs text-rose-500">{errors.ownerName}</p>}
      </div>

      <div className="space-y-1">
        <label htmlFor="rep-title-input" className="block text-xs font-semibold">
          Representative Designation
        </label>
        <input
          id="rep-title-input"
          name="veriq_org_rep_title_ref"
          type="text"
          autoComplete="off"
          value={repTitle}
          onChange={(e) => setRepTitle(e.target.value)}
          placeholder="Enter representative designation"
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
          name="veriq_org_owner_mail_ref"
          type="email"
          autoComplete="new-password"
          value={ownerEmail}
          onChange={(e) => setOwnerEmail(e.target.value)}
          placeholder="Enter owner or representative email"
          className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
        />
      </div>
    </div>
  );
}
