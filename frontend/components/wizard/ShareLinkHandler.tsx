"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

import { getApiClient } from "@/lib/api";
import { decodeSharePayload } from "@/lib/project";
import { useWizard } from "@/store/wizard";

export function ShareLinkHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const handled = useRef(false);
  const hydrateFromShare = useWizard((s) => s.hydrateFromShare);
  const setNotice = useWizard((s) => s.setNotice);

  useEffect(() => {
    const encoded = searchParams.get("d");
    if (!encoded || handled.current) return;
    handled.current = true;

    try {
      const payload = decodeSharePayload(encoded);
      hydrateFromShare(payload.f, payload.s);
      getApiClient()
        .getAssumptions()
        .then((assumptions) => {
          if (assumptions.engine_version !== payload.e) {
            setNotice(
              `This shared scenario was saved with model ${payload.e}; it is being re-run with ${assumptions.engine_version}. Results may differ.`,
            );
          }
        })
        .catch(() => {});
      router.replace("/wizard/results");
    } catch (err) {
      setNotice(
        `This share link could not be read${
          err instanceof Error ? `: ${err.message}` : ""
        }. Enter the facility details manually.`,
      );
      router.replace("/wizard/facility");
    }
  }, [hydrateFromShare, router, searchParams, setNotice]);

  return null;
}
