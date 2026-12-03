"use client";

interface TargetSliderProps {
  value: number | null;
  onChange: (value: number) => void;
}

export function TargetSlider({ value, onChange }: TargetSliderProps) {
  const current = value ?? 40;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label
          htmlFor="co2-target"
          className="block text-sm font-medium text-slate-700"
        >
          CO₂ reduction target
        </label>
        <span className="text-lg font-semibold text-brand-800">{current}%</span>
      </div>
      <input
        id="co2-target"
        type="range"
        min={1}
        max={100}
        step={1}
        value={current}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={`${current} percent CO2 reduction`}
        className="mt-2 w-full accent-brand-700"
      />
      <div className="flex justify-between text-xs text-slate-500">
        <span>1%</span>
        <span>100%</span>
      </div>
    </div>
  );
}
