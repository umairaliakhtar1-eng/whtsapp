import { useState, type ReactNode } from "react";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-brand-50 via-slate-50 to-white px-4">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-600 text-sm font-bold text-white">
            WA
          </span>
          <div>
            <div className="text-lg font-semibold">WA Suite</div>
            <div className="text-xs text-slate-400">WhatsApp bulk sender — Cloud API + Baileys</div>
          </div>
        </div>

        <div className="card">
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-5">{children}</div>
        </div>

        <div className="mt-4 text-center text-sm text-slate-500">{footer}</div>
      </div>
    </div>
  );
}

export function useFormError() {
  const [error, setError] = useState<string | null>(null);
  return { error, setError };
}
