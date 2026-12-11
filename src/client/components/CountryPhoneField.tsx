import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Search } from 'lucide-react';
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
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const activeOption = useMemo(
    () =>
      COUNTRY_DIAL_CODES.find((c) => c.code === countryCode) ??
      COUNTRY_DIAL_CODES[0],
    [countryCode]
  );

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return COUNTRY_DIAL_CODES;
    return COUNTRY_DIAL_CODES.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.dial.toLowerCase().includes(q)
    );
  }, [search]);

  useEffect(() => {
    setActiveIndex(0);
  }, [search, open]);

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const normalized = useMemo(() => {
    const trimmed = localNumber.trim();
    if (!trimmed) return { valid: false, e164: '' };
    return parseAndNormalizePhone(trimmed, countryCode || 'SA');
  }, [countryCode, localNumber]);

  const selectCountry = (code: string) => {
    onCountryChange(code);
    setOpen(false);
    setSearch('');
    triggerRef.current?.focus();
  };

  const listboxId = `${id}-country-listbox`;

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={id}
        className="block font-sans text-xs font-semibold text-[#E8E1D2]"
      >
        {label} {required && <span className="text-[#83B5ED]">*</span>}
      </label>

      <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
        {/* Accessible Searchable Country Combobox */}
        <div className="relative w-full shrink-0 sm:w-44">
          <button
            ref={triggerRef}
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-haspopup="listbox"
            aria-controls={listboxId}
            aria-label={`${label} country code (${activeOption.label})`}
            onClick={() => setOpen((v) => !v)}
            className={`atlas-tactile flex min-h-[44px] w-full items-center justify-between gap-2 border px-3 py-2 text-left font-mono text-xs text-[#E8E1D2] transition-colors ${
              open
                ? 'border-[#D5BD8B] bg-[#071426] ring-1 ring-[#83B5ED]/35'
                : 'border-[#B89A62]/30 bg-[#030914] hover:border-[#D5BD8B]/65'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2">
              <CountryFlagIcon code={activeOption.code} />
              <span className="truncate tabular-nums">
                {activeOption.code === 'INTL'
                  ? 'Other (+)'
                  : `${activeOption.code} ${activeOption.dial}`}
              </span>
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 text-[#B89A62] transition-transform duration-150 ${
                open ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {open && (
            <div
              className="atlas-reveal-in absolute top-[calc(100%+4px)] left-0 z-50 w-full min-w-[270px] border border-[#D5BD8B]/55 bg-[#040D1B] shadow-[0_20px_48px_rgba(0,0,0,0.88)]"
            >
              <div className="flex items-center gap-2 border-b border-[#263D59]/70 px-3 py-2">
                <Search className="h-3.5 w-3.5 shrink-0 text-[#83B5ED]" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setActiveIndex((i) =>
                        filteredOptions.length === 0 ? 0 : (i + 1) % filteredOptions.length
                      );
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setActiveIndex((i) =>
                        filteredOptions.length === 0
                          ? 0
                          : (i - 1 + filteredOptions.length) % filteredOptions.length
                      );
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      const chosen = filteredOptions[activeIndex];
                      if (chosen) selectCountry(chosen.code);
                    }
                  }}
                  placeholder="Search country or +code..."
                  aria-label="Filter countries by name or dial code"
                  className="w-full bg-transparent font-sans text-xs text-[#E8E1D2] placeholder-[#E8E1D2]/40 focus:outline-none"
                />
              </div>

              <ul
                id={listboxId}
                role="listbox"
                aria-label={`${label} country options`}
                className="max-h-60 overflow-y-auto divide-y divide-[#263D59]/30 py-1"
              >
                {filteredOptions.length === 0 ? (
                  <li className="px-3 py-3 text-center font-mono text-[11px] text-[#E8E1D2]/50">
                    No countries match &ldquo;{search}&rdquo;
                  </li>
                ) : (
                  filteredOptions.map((c, idx) => {
                    const isSelected = c.code === activeOption.code;
                    const isHighlighted = idx === activeIndex;
                    return (
                      <li key={c.code} role="option" aria-selected={isSelected}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => selectCountry(c.code)}
                          className={`flex min-h-[44px] w-full items-center justify-between gap-2.5 px-3 py-2 text-left text-xs transition-colors ${
                            isSelected
                              ? 'bg-[#122847] text-[#F0DFB8]'
                              : isHighlighted
                                ? 'bg-[#09182B] text-[#E8E1D2]'
                                : 'text-[#E8E1D2]/85 hover:bg-[#09182B]'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <CountryFlagIcon code={c.code} />
                            <span className="truncate font-sans">{c.label}</span>
                          </span>
                          {isSelected && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#D5BD8B]" aria-hidden="true" />
                          )}
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          )}
        </div>

        <div className="flex min-h-[44px] flex-1 items-center border border-[#B89A62]/30 bg-[#030914] transition-colors focus-within:border-[#D5BD8B] focus-within:ring-1 focus-within:ring-[#83B5ED]/35">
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
        <p role="alert" className="mt-1 text-xs text-[#FCA5A5]">
          {error}
        </p>
      )}
    </div>
  );
};
