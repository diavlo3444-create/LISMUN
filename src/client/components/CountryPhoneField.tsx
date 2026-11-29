import React, { useMemo } from 'react';
import { Globe } from 'lucide-react';
import {
  COUNTRY_DIAL_CODES,
  parseAndNormalizePhone,
} from '../../shared/intake';

export const CountryFlagIcon: React.FC<{
  code: string;
  className?: string;
}> = ({ code, className = 'h-3.5 w-5 shrink-0' }) => {
  const c = code.toUpperCase();

  if (c === 'SA') {
    return (
      <svg
        viewBox="0 0 24 16"
        className={`${className} border border-white/15`}
        aria-hidden="true"
      >
        <rect width="24" height="16" fill="#006C35" />
        {/* Stylized white Shahada calligraphic band */}
        <path
          d="M5 4.8h14M6.5 6.8h11M8.2 4.1v3.1M12 3.9v3.4M15.8 4.2v2.9"
          stroke="#FFFFFF"
          strokeWidth="1.05"
          strokeLinecap="round"
        />
        {/* White ceremonial sword blade & hilt */}
        <path
          d="M6.2 10.9h11.6M16.4 9.7v2.4"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (c === 'AE') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} border border-white/15`} aria-hidden="true">
        <rect width="24" height="5.33" y="0" fill="#00732F" />
        <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
        <rect width="24" height="5.33" y="10.67" fill="#000000" />
        <rect width="6.5" height="16" x="0" y="0" fill="#FF0000" />
      </svg>
    );
  }

  if (c === 'KW') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} border border-white/15`} aria-hidden="true">
        <rect width="24" height="5.33" y="0" fill="#007A3D" />
        <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
        <rect width="24" height="5.33" y="10.67" fill="#CE1126" />
        <polygon points="0,0 7,5.33 7,10.67 0,16" fill="#000000" />
      </svg>
    );
  }

  if (c === 'BH') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} border border-white/15`} aria-hidden="true">
        <rect width="24" height="16" fill="#CE1126" />
        <polygon points="0,0 7,0 9,1.6 7,3.2 9,4.8 7,6.4 9,8 7,9.6 9,11.2 7,12.8 9,14.4 7,16 0,16" fill="#FFFFFF" />
      </svg>
    );
  }

  if (c === 'QA') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} border border-white/15`} aria-hidden="true">
        <rect width="24" height="16" fill="#8D1B3D" />
        <polygon points="0,0 7,0 9,1.6 7,3.2 9,4.8 7,6.4 9,8 7,9.6 9,11.2 7,12.8 9,14.4 7,16 0,16" fill="#FFFFFF" />
      </svg>
    );
  }

  if (c === 'OM') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} border border-white/15`} aria-hidden="true">
        <rect width="24" height="5.33" y="0" fill="#FFFFFF" />
        <rect width="24" height="5.34" y="5.33" fill="#DB161B" />
        <rect width="24" height="5.33" y="10.67" fill="#008000" />
        <rect width="6.5" height="16" fill="#DB161B" />
      </svg>
    );
  }

  if (c === 'EG') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} border border-white/15`} aria-hidden="true">
        <rect width="24" height="5.33" y="0" fill="#CE1126" />
        <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
        <rect width="24" height="5.33" y="10.67" fill="#000000" />
        <rect x="10.8" y="6.5" width="2.4" height="3" fill="#C09300" />
      </svg>
    );
  }

  if (c === 'JO') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} border border-white/15`} aria-hidden="true">
        <rect width="24" height="5.33" y="0" fill="#000000" />
        <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
        <rect width="24" height="5.33" y="10.67" fill="#007A3D" />
        <polygon points="0,0 10,8 0,16" fill="#CE1126" />
      </svg>
    );
  }

  if (c === 'LB') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} border border-white/15`} aria-hidden="true">
        <rect width="24" height="4" y="0" fill="#EE161F" />
        <rect width="24" height="8" y="4" fill="#FFFFFF" />
        <rect width="24" height="4" y="12" fill="#EE161F" />
        <polygon points="12,5 9.5,10.5 14.5,10.5" fill="#00A651" />
      </svg>
    );
  }

  if (c === 'GB') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} border border-white/15`} aria-hidden="true">
        <rect width="24" height="16" fill="#012169" />
        <path d="M0 0 L24 16 M24 0 L0 16" stroke="#FFFFFF" strokeWidth="2.8" />
        <path d="M0 0 L24 16 M24 0 L0 16" stroke="#C8102E" strokeWidth="1.3" />
        <path d="M12 0 V16 M0 8 H24" stroke="#FFFFFF" strokeWidth="4.2" />
        <path d="M12 0 V16 M0 8 H24" stroke="#C8102E" strokeWidth="2.4" />
      </svg>
    );
  }

  if (c === 'US') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} border border-white/15`} aria-hidden="true">
        <rect width="24" height="16" fill="#FFFFFF" />
        <rect y="0" width="24" height="2.3" fill="#B22234" />
        <rect y="4.6" width="24" height="2.3" fill="#B22234" />
        <rect y="9.2" width="24" height="2.3" fill="#B22234" />
        <rect y="13.7" width="24" height="2.3" fill="#B22234" />
        <rect width="10.5" height="9.2" fill="#3C3B6E" />
      </svg>
    );
  }

  if (c === 'PK') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} border border-white/15`} aria-hidden="true">
        <rect width="24" height="16" fill="#01411C" />
        <rect width="6" height="16" fill="#FFFFFF" />
        <circle cx="15.2" cy="8" r="3.6" fill="#FFFFFF" />
        <circle cx="16.4" cy="7.3" r="3.1" fill="#01411C" />
      </svg>
    );
  }

  if (c === 'IN') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} border border-white/15`} aria-hidden="true">
        <rect width="24" height="5.33" y="0" fill="#FF9933" />
        <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
        <rect width="24" height="5.33" y="10.67" fill="#138808" />
        <circle cx="12" cy="8" r="1.8" fill="none" stroke="#000080" strokeWidth="0.9" />
      </svg>
    );
  }

  if (c === 'TR') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} border border-white/15`} aria-hidden="true">
        <rect width="24" height="16" fill="#E30A17" />
        <circle cx="10.2" cy="8" r="3.6" fill="#FFFFFF" />
        <circle cx="11.4" cy="8" r="2.9" fill="#E30A17" />
        <circle cx="14.5" cy="8" r="1.1" fill="#FFFFFF" />
      </svg>
    );
  }

  if (c === 'DE') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} border border-white/15`} aria-hidden="true">
        <rect width="24" height="5.33" y="0" fill="#000000" />
        <rect width="24" height="5.34" y="5.33" fill="#DD0000" />
        <rect width="24" height="5.33" y="10.67" fill="#FFCE00" />
      </svg>
    );
  }

  if (c === 'FR') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} border border-white/15`} aria-hidden="true">
        <rect width="8" height="16" x="0" fill="#002395" />
        <rect width="8" height="16" x="8" fill="#FFFFFF" />
        <rect width="8" height="16" x="16" fill="#ED2939" />
      </svg>
    );
  }

  return <Globe className="h-3.5 w-3.5 shrink-0 text-[#83B5ED]" aria-hidden="true" />;
};

interface CountryPhoneFieldProps {
  id: string;
  label: string;
  required?: boolean;
  countryCode: string;
  localNumber: string;
  onCountryChange: (code: string) => void;
  onLocalNumberChange: (val: string) => void;
  error?: string;
  hint?: string;
  placeholder?: string;
}

export const CountryPhoneField: React.FC<CountryPhoneFieldProps> = ({
  id,
  label,
  required = true,
  countryCode,
  localNumber,
  onCountryChange,
  onLocalNumberChange,
  error,
  hint,
  placeholder,
}) => {
  const activeOption = useMemo(
    () =>
      COUNTRY_DIAL_CODES.find((c) => c.code === countryCode) ??
      COUNTRY_DIAL_CODES[0],
    [countryCode]
  );

  const normalized = useMemo(() => {
    const trimmed = localNumber.trim();
    if (!trimmed) return { valid: false, e164: '' };
    return parseAndNormalizePhone(trimmed, countryCode || 'SA');
  }, [countryCode, localNumber]);

  return (
    <div>
      <label
        htmlFor={id}
        className="block font-sans text-xs font-semibold text-[#E8E1D2]"
      >
        {label} {required && <span className="text-[#83B5ED]">*</span>}
      </label>

      <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex w-full shrink-0 items-center border border-[#B89A62]/30 bg-[#030914] px-2.5 sm:w-44">
          <CountryFlagIcon code={activeOption.code} />
          <select
            aria-label={`${label} country code`}
            value={activeOption.code}
            onChange={(e) => onCountryChange(e.target.value)}
            className="w-full appearance-none bg-[#030914] py-2.5 pl-2 pr-5 font-mono text-xs text-[#E8E1D2] focus:outline-none"
          >
            {COUNTRY_DIAL_CODES.map((c) => (
              <option key={c.code} value={c.code} className="bg-[#030914] text-[#E8E1D2]">
                {c.code === 'INTL' ? 'Other (+)' : `${c.code} ${c.dial}`}
              </option>
            ))}
          </select>
          <span className="pointer-events-none font-mono text-[10px] text-[#B89A62]">
            ▾
          </span>
        </div>

        <div className="flex flex-1 items-center border border-[#B89A62]/30 bg-[#030914] focus-within:border-[#D5BD8B] focus-within:ring-1 focus-within:ring-[#83B5ED]/35">
          <span className="border-r border-[#B89A62]/20 px-3 py-2.5 font-mono text-xs tabular-nums text-[#D5BD8B]">
            {activeOption.dial}
          </span>
          <input
            id={id}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            value={localNumber}
            onChange={(e) => onLocalNumberChange(e.target.value)}
            placeholder={
              placeholder ||
              (activeOption.code === 'SA'
                ? '5X XXX XXXX'
                : activeOption.code === 'INTL'
                  ? '+XX XXX XXX XXXX'
                  : 'Phone number')
            }
            className="w-full bg-transparent px-3 py-2.5 font-mono text-sm text-[#E8E1D2] placeholder-[#E8E1D2]/35 focus:outline-none"
          />
        </div>
      </div>

      {normalized.valid ? (
        <p className="mt-1 font-mono text-[10.5px] tabular-nums text-[#86EFAC]/90">
          Normalized: {normalized.e164}
        </p>
      ) : localNumber.trim().length > 0 ? (
        <p className="mt-1 font-mono text-[10.5px] text-[#FCD34D]">
          {activeOption.code === 'SA'
            ? 'Enter a valid Saudi mobile/landline number (e.g. 50 123 4567).'
            : 'Enter a valid phone number for the selected country.'}
        </p>
      ) : hint ? (
        <p className="mt-1 text-[11px] text-[#E8E1D2]/55">{hint}</p>
      ) : null}

      {error && (
        <p className="mt-1 text-xs text-[#FCA5A5]">{error}</p>
      )}
    </div>
  );
};
