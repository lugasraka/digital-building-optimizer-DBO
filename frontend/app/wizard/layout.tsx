"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";

import { SiteFooter } from "@/components/SiteFooter";
import { TopProgressBar } from "@/components/ui";
import { ShareLinkHandler } from "@/components/wizard/ShareLinkHandler";
import { StepIndicator } from "@/components/wizard/StepIndicator";
import { WizardNav } from "@/components/wizard/WizardNav";
import { STEP_TITLES, STEPS, useWizard, type StepId } from "@/store/wizard";

export default function WizardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const setActiveStep = useWizard((s) => s.setActiveStep);
  const activeStep = useWizard((s) => s.activeStep);
  const busy = useWizard(
    (s) => s.pending.baseline || s.pending.optimize || s.pending.resilience,
  );
  const mainRef = useRef<HTMLElement>(null);

  // The URL is the source of truth for the active step.
  useEffect(() => {
    const step = pathname.split("/").pop() as StepId;
    if (STEPS.includes(step)) {
      setActiveStep(step);
    }
  }, [pathname, setActiveStep]);

  useEffect(() => {
    // Move keyboard/screen-reader focus to the new step without scrolling the
    // page, which would push the header and progress bar out of view.
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={null}>
        <ShareLinkHandler />
      </Suspense>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-700 focus:shadow"
      >
        Skip to main content
      </a>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto w-full max-w-5xl px-4 pt-5 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/wizard/facility" className="flex items-center gap-3">
              <LogoMark />
              <span>
                <span className="block text-base font-semibold tracking-tight text-slate-900">
                  Digital Building Optimizer
                </span>
                <span className="block text-xs text-slate-600">
                  Energy, emissions &amp; resilience planning · prototype
                </span>
              </span>
            </Link>
            <nav aria-label="Project links" className="flex items-center gap-4">
              <Link
                href="/projects"
                className="text-sm font-medium text-slate-600 hover:text-brand-700 hover:underline underline-offset-4"
              >
                Projects
              </Link>
              <Link
                href="/about"
                className="text-sm font-medium text-slate-600 hover:text-brand-700 hover:underline underline-offset-4"
              >
                About
              </Link>
              <Link
                href="/methods"
                className="text-sm font-medium text-brand-700 hover:text-brand-800 hover:underline underline-offset-4"
              >
                Data &amp; Methods
              </Link>
            </nav>
          </div>
          <StepIndicator />
        </div>
        <TopProgressBar active={busy} />
      </header>
      <main
        id="main"
        ref={mainRef}
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 outline-none"
      >
        <p className="sr-only" aria-live="polite">
          {STEP_TITLES[activeStep]}
        </p>
        {children}
      </main>
      <SiteFooter />
      <WizardNav />
    </div>
  );
}

function LogoMark() {
  return (
    <svg
      width="36"
      height="36"
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* building silhouette */}
      <path
        d="M6 32V10l12-6v28"
        stroke="#0f766e"
        strokeWidth="2.4"
        strokeLinejoin="round"
        fill="#f0fdfa"
      />
      <path d="M18 14h12v18" stroke="#0f766e" strokeWidth="2.4" fill="none" />
      <path
        d="M18 32h18"
        stroke="#0f766e"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* bolt */}
      <path d="M15 8l-4 9h5l-3 11 9-13h-5l3-7z" fill="#059669" />
    </svg>
  );
}
