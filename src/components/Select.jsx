import { useState, useRef, useEffect } from "react";

export default function Select({ value, onChange, options, placeholder = "Select…", disabled = false, className = "" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function onClickOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const selected = options.find((o) => o.value === value);

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left text-ink outline-none transition focus:border-brand focus:ring-1 focus:ring-brand disabled:opacity-50"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--line)" }}
      >
        <span className={selected ? "text-ink" : "text-ink-faint"}>{selected ? selected.label : placeholder}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`text-ink-faint transition-transform ${open ? "rotate-180" : ""}`}>
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div
          className="absolute z-50 mt-1 w-full rounded-lg border shadow-lg max-h-60 overflow-auto"
          style={{ backgroundColor: "var(--surface)", borderColor: "var(--line)" }}
        >
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => { onChange(o.value); setOpen(false); }}
              className={`w-full text-left px-3 py-2 text-sm transition ${o.value === value ? "bg-brand-light text-brand font-medium" : "text-ink hover:bg-brand-light"}`}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}