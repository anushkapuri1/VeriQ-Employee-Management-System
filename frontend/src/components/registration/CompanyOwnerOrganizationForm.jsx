import React from 'react';
import { Building2, Users, MapPin, Hash, Globe, Loader2 } from 'lucide-react';
import CountrySelect from '../ui/CountrySelect';
import SearchableSelect from '../ui/SearchableSelect';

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
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5" data-testid="company-owner-org-form">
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
          placeholder={userPhone || '+919876543210'}
          className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
        />
      </div>

      {/* Row 6: Company Address */}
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
          placeholder={userEmail || 'info@company.com'}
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

      {/* Row 8: Owner / Authorized Representative | Representative Designation */}
      <div className="space-y-1">
        <label htmlFor="owner-name-input" className="block text-xs font-semibold">
          Owner / Authorized Representative <span className="text-rose-500">*</span>
        </label>
        <input
          id="owner-name-input"
          type="text"
          value={ownerName}
          onChange={(e) => setOwnerName(e.target.value)}
          placeholder={userFullName || 'Full Name'}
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
          placeholder={userEmail || 'owner@company.com'}
          className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
        />
      </div>
    </div>
  );
}
