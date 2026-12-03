import type { ObjectiveMode, Vintage } from "./types";

export const OBJECTIVE_LABELS: Record<ObjectiveMode, string> = {
  max_npv: "Maximize financial return",
  target_co2: "Meet a CO₂ reduction target",
};

export const VINTAGE_LABELS: Record<Vintage, string> = {
  pre1980: "Before 1980",
  "1980_2004": "1980–2004",
  post2004: "After 2004",
};

export const CLIMATE_ZONE_LABELS: Record<string, string> = {
  very_cold_cold: "Very cold / cold",
  mixed_humid: "Mixed humid",
  mixed_dry_marine: "Mixed dry / marine",
  hot_humid: "Hot humid",
  hot_dry: "Hot dry",
};

export const HAZARD_LABELS: Record<string, string> = {
  extreme_heat: "Extreme heat",
  cold: "Cold",
  flood: "Flood",
  hurricane: "Hurricane",
  wildfire: "Wildfire",
};

export const ASSET_LABELS: Record<string, string> = {
  pv: "Solar PV",
  bess: "Battery storage",
  heat_pump: "Heat pump",
  none: "No assets",
};

export function enumLabel(value: string, labels: Record<string, string>): string {
  return labels[value] ?? value.replace(/_/g, " ");
}
