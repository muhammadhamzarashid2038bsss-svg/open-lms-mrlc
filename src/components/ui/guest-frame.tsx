import type { ReactNode } from "react";
import { LanguageSelector } from "@/components/i18n/language-selector";
import { MrlcLogo } from "./mrlc-logo";

/// Public pages stay out of the signed-in menu. A short card on the soft
/// off-white page is easier to read in bright light than a full-width form.
export function GuestFrame({
  title,
  lede,
  schoolName,
  children,
  brand = "none",
}: {
  title: string;
  lede?: string;
  /// Full legal centre name on the public gate only.
  schoolName?: string;
  children: ReactNode;
  /// home: centred logo on the sign-in gate. sign-in: compact logo beside the form title.
  brand?: "home" | "sign-in" | "none";
}) {
  return (
    <div className="app-foundation flex min-h-dvh items-center justify-center px-4 py-8">
      <main id="main-content" className="flex w-full min-w-0 max-w-lg flex-col gap-6 rounded-2xl border border-line bg-card p-6">
        <div className="flex justify-end">
          <LanguageSelector />
        </div>
        {brand === "home" ? (
          <header className="flex flex-col items-center gap-3 text-center">
            <MrlcLogo size="gate" surface="gate" />
            <div className="flex flex-col gap-1">
              <h1 className="break-words text-3xl font-semibold leading-tight text-ink">{title}</h1>
              {schoolName ? <p className="text-base font-medium leading-snug text-muted">{schoolName}</p> : null}
            </div>
            {lede ? <p className="max-w-prose break-words text-lg leading-7 text-muted">{lede}</p> : null}
          </header>
        ) : brand === "sign-in" ? (
          <>
            <header className="flex flex-col gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <MrlcLogo size="compact" surface="shell" />
                <h1 className="min-w-0 flex-1 break-words text-2xl font-semibold leading-tight text-ink">{title}</h1>
              </div>
              {lede ? <p className="break-words text-lg leading-7 text-muted">{lede}</p> : null}
            </header>
          </>
        ) : (
          <>
            <h1 className="break-words text-3xl font-semibold leading-tight text-ink">{title}</h1>
            {lede ? <p className="break-words text-lg leading-7 text-muted">{lede}</p> : null}
          </>
        )}
        {children}
      </main>
    </div>
  );
}