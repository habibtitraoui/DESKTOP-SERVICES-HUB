import type { ReactNode } from "react";
import { getSettings } from "@/lib/settings";

const HIGHLIGHTS = [
  { title: "One dashboard", body: "Every frequently used service in a single, searchable place." },
  { title: "One click", body: "Shortcuts open the real website in a new tab — the hub never proxies it." },
  { title: "Private by design", body: "A single administrator account. No public sign-up, no shared access." },
];

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const settings = await getSettings();

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_minmax(0,1fr)]">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-10 text-sidebar-foreground lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -top-32 -left-24 size-[28rem] rounded-full opacity-25 blur-3xl"
          style={{ background: "radial-gradient(circle, #2dd4bf 0%, transparent 68%)" }}
          aria-hidden="true"
        />

        <div className="relative">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-gradient-to-br from-teal-400 to-teal-600 text-slate-950">
              <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true">
                <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" fill="currentColor" />
                <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" fill="currentColor" opacity="0.45" />
                <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" fill="currentColor" opacity="0.45" />
                <rect x="13.5" y="13.5" width="7" height="7" rx="1.8" fill="currentColor" />
              </svg>
            </span>
            <span className="text-sm font-semibold tracking-tight text-sidebar-strong">{settings.appName}</span>
          </div>
        </div>

        <div className="relative max-w-md">
          <h2 className="text-[1.75rem] leading-tight font-semibold tracking-tight text-sidebar-strong">
            One dashboard.
            <br />
            All your websites.
            <br />
            <span className="text-sidebar-primary">One click away.</span>
          </h2>

          <ul className="mt-9 space-y-5">
            {HIGHLIGHTS.map((item) => (
              <li key={item.title} className="flex gap-3.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-sidebar-primary" aria-hidden="true" />
                <div>
                  <p className="text-sm font-medium text-sidebar-strong">{item.title}</p>
                  <p className="mt-0.5 text-[0.82rem] leading-relaxed text-sidebar-foreground">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-[0.7rem] text-sidebar-foreground/60">
          Private installation · single administrator · links open directly in your browser
        </p>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-[24rem]">{children}</div>
      </div>
    </div>
  );
}
