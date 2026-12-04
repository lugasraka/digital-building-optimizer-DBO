"use client";

import { useCallback, useEffect, useState } from "react";

import { BuildingTypeCards } from "@/components/inputs/BuildingTypeCards";
import { FloorAreaInput } from "@/components/inputs/FloorAreaInput";
import { VintageSelect } from "@/components/inputs/VintageSelect";
import { ZipLookup } from "@/components/inputs/ZipLookup";
import { getApiClient } from "@/lib/api";
import { ErrorPanel, ProgressBar } from "@/components/ui";
import type {
  BuildingType,
  FacilityInput,
  ReferenceBuildingType,
  ReferenceDemoZip,
  Vintage,
} from "@/lib/types";
import { validateFacility } from "@/lib/validation";
import { useWizard } from "@/store/wizard";

export default function FacilityPage() {
  const setFacility = useWizard((s) => s.setFacility);
  const storedFacility = useWizard((s) => s.facility);

  const [buildingTypes, setBuildingTypes] = useState<ReferenceBuildingType[]>([]);
  const [demoZips, setDemoZips] = useState<ReferenceDemoZip[]>([]);
  const [referenceError, setReferenceError] = useState<string | null>(null);
  const [referenceLoading, setReferenceLoading] = useState(true);
  const [touched, setTouched] = useState({ zip: false, area: false });
  const [zip, setZip] = useState(storedFacility?.zip_code ?? "");
  const [buildingType, setBuildingType] = useState<BuildingType>(
    storedFacility?.building_type ?? "office",
  );
  const [area, setArea] = useState(
    storedFacility ? String(storedFacility.floor_area_sqft) : "",
  );
  const [vintage, setVintage] = useState<Vintage | "">(
    storedFacility?.vintage ?? "",
  );

  const loadReference = useCallback(() => {
    setReferenceError(null);
    setReferenceLoading(true);
    const client = getApiClient();
    Promise.all([client.getBuildingTypes(), client.getDemoZips()])
      .then(([types, zips]) => {
        setBuildingTypes(types);
        setDemoZips(zips);
      })
      .catch((e) =>
        setReferenceError(
          e instanceof Error ? e.message : "Reference data could not be loaded.",
        ),
      )
      .finally(() => setReferenceLoading(false));
  }, []);

  useEffect(() => {
    loadReference();
  }, [loadReference]);

  useEffect(() => {
    const facility: FacilityInput = {
      zip_code: zip,
      building_type: buildingType,
      floor_area_sqft: area === "" ? 0 : Number(area),
      vintage: vintage === "" ? null : vintage,
    };
    setFacility(facility);
  }, [zip, buildingType, area, vintage, setFacility]);

  const errors = validateFacility({
    zip_code: zip,
    building_type: buildingType,
    floor_area_sqft: area === "" ? 0 : Number(area),
    vintage: vintage === "" ? null : vintage,
  });

  return (
    <div className="space-y-8">
      {referenceError && (
        <ErrorPanel
          title="Reference data unavailable"
          detail={`${referenceError} You can still enter a ZIP and use the default building type.`}
          onRetry={loadReference}
        />
      )}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">
          Where is your facility?
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          A 5-digit US ZIP code resolves climate zone, grid emissions, and
          local tariffs.
        </p>
        <div className="mt-4">
          <ZipLookup
            zip={zip}
            demoZips={demoZips}
            onChange={setZip}
            onBlur={() => setTouched((t) => ({ ...t, zip: true }))}
            error={touched.zip ? errors.zip_code : undefined}
          />
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">
          What kind of building?
        </h2>
        <div className="mt-4">
          {buildingTypes.length === 0 && referenceLoading ? (
            <ProgressBar
              label="Loading building types and demo ZIPs…"
              hint="Fetching reference data from the DBO API."
            />
          ) : (
            <BuildingTypeCards
              value={buildingType}
              types={buildingTypes}
              onChange={setBuildingType}
            />
          )}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">
          How big is it?
        </h2>
        <div className="mt-4 flex flex-wrap gap-8">
          <div>
            <FloorAreaInput
              value={area}
              onChange={setArea}
              onBlur={() => setTouched((t) => ({ ...t, area: true }))}
              error={touched.area ? errors.floor_area_sqft : undefined}
            />
          </div>
          <VintageSelect value={vintage} onChange={setVintage} />
        </div>
      </section>
    </div>
  );
}
