import { ChevronDown, GraduationCap } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { filterUniversities, getUniversitiesForCountry } from '../data/universities';

interface SchoolComboboxProps {
  id: string;
  country: string;
  value: string;
  onChange: (nextValue: string) => void;
  onFocus?: () => void;
  placeholder?: string;
  inputClassName?: string;
}

export function SchoolCombobox({
  id,
  country,
  value,
  onChange,
  onFocus,
  placeholder = 'Search or type your school',
  inputClassName,
}: SchoolComboboxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const countryTotal = useMemo(() => getUniversitiesForCountry(country).length, [country]);
  const suggestions = useMemo(() => filterUniversities(country, value, 16), [country, value]);
  const trimmedValue = value.trim();
  const hasExactMatch = suggestions.some(
    (s) => s.name.toLowerCase() === trimmedValue.toLowerCase()
  );

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setActiveIndex(0);
  }, [country, value]);

  const handleSelect = (schoolName: string) => {
    onChange(schoolName.slice(0, 120));
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <GraduationCap className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-listbox`}
          aria-autocomplete="list"
          value={value}
          onFocus={() => {
            setOpen(true);
            onFocus?.();
          }}
          onChange={(e) => {
            onChange(e.target.value.slice(0, 120));
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
              setOpen(true);
              return;
            }
            if (e.key === 'Escape') {
              setOpen(false);
              return;
            }
            if (suggestions.length === 0) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIndex((prev) => (prev + 1) % suggestions.length);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
            } else if (e.key === 'Enter' && open && suggestions[activeIndex]) {
              e.preventDefault();
              handleSelect(suggestions[activeIndex].name);
            }
          }}
          placeholder={
            countryTotal > 0 ? `Search ${country} schools...` : placeholder
          }
          autoComplete="organization"
          className={
            inputClassName ??
            'w-full rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 pl-9 pr-8 py-2.5 text-sm text-slate-100'
          }
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label="Toggle school dropdown"
          onClick={() => setOpen((prev) => !prev)}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-200 cursor-pointer"
        >
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {open && (suggestions.length > 0 || trimmedValue.length >= 2) && (
        <ul
          id={`${id}-listbox`}
          role="listbox"
          className="absolute z-40 mt-1.5 w-full max-h-60 overflow-y-auto rounded-lg border border-[#2C3644] bg-[#0D1117] shadow-2xl divide-y divide-[#1A212B]"
        >
          {suggestions.map((entry, idx) => (
            <li key={entry.name} role="option" aria-selected={idx === activeIndex}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(entry.name);
                }}
                className={`w-full text-left px-3 py-2 text-xs transition-colors cursor-pointer ${
                  idx === activeIndex
                    ? 'bg-cyan-500/15 text-cyan-200'
                    : 'text-slate-200 hover:bg-[#171E28]'
                }`}
              >
                <div className="font-medium leading-snug">{entry.name}</div>
                {(entry.short || entry.city) && (
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {[entry.short, entry.city].filter(Boolean).join(' · ')}
                  </div>
                )}
              </button>
            </li>
          ))}

          {trimmedValue.length >= 2 && !hasExactMatch && (
            <li role="option" aria-selected={false}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(trimmedValue);
                }}
                className="w-full text-left px-3 py-2 text-xs text-cyan-300 bg-[#0B1118] hover:bg-[#141E2B] cursor-pointer"
              >
                Use custom school: <span className="font-semibold">{trimmedValue}</span>
              </button>
            </li>
          )}

          {countryTotal === 0 && trimmedValue.length < 2 && (
            <li className="px-3 py-2 text-[11px] text-slate-500">
              Type your school, college, or university name manually.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
