import { ReactNode } from 'react';

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  compact = true,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: ReactNode;
  compact?: boolean;
}) {
  return (
    <header title={eyebrow} className={`flex min-w-0 flex-col gap-2 rounded-lg border border-slate-200 bg-white px-3 sm:flex-row sm:items-center sm:justify-between ${compact ? 'py-1.5' : 'py-3'}`}>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3">
        <h1 className="shrink-0 text-base font-semibold leading-5 tracking-tight text-slate-900">{title}</h1>
        {description ? <details className="group min-w-0 text-xs text-slate-500"><summary className="cursor-pointer select-none list-none text-slate-400 hover:text-cyan-700" aria-label={`Ayuda de ${title}`}>Información <span aria-hidden="true">&#9432;</span></summary><p className="mt-1 max-w-2xl leading-5">{description}</p></details> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
