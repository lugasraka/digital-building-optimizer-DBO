"use client";

interface FloorAreaInputProps {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  onBlur?: () => void;
}

export function FloorAreaInput({
  value,
  onChange,
  error,
  onBlur,
}: FloorAreaInputProps) {
  return (
    <div>
      <label
        htmlFor="floor-area"
        className="block text-sm font-medium text-slate-700"
      >
        Floor area (sqft)
      </label>
      <div className="relative mt-1">
        <input
          id="floor-area"
          type="text"
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ""))}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "floor-area-error" : undefined}
          placeholder="e.g. 50000"
          className="block w-48 rounded-lg border border-slate-300 px-3 py-2 pr-14 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-500">
          sqft
        </span>
      </div>
      {error && (
        <p id="floor-area-error" role="alert" className="mt-1 text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
