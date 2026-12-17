import { ReactNode } from 'react';
import { BarChart3, Boxes, ShoppingCart, Wallet } from 'lucide-react';
import { SoftwareOwnerMark } from '@/components/ui/software-owner-mark';

export function AuthShell({
  children,
  title = 'Informes Gerenciales',
  subtitle,
  description = 'Consulta y analiza las finanzas, ventas, compras y stock de tu empresa.',
}: {
  children: ReactNode;
  title?: ReactNode;
  subtitle?: string;
  description?: string;
}) {
  return (
    <div className="relative flex min-h-dvh flex-col bg-[#091428]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(0,180,255,0.14),transparent_28%),radial-gradient(circle_at_top_right,rgba(76,29,149,0.08),transparent_24%),linear-gradient(135deg,#071122_0%,#0c1730_48%,#0b1430_100%)]" />

      <main className="relative mx-auto grid w-full max-w-[1040px] flex-1 content-center items-center gap-7 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12 lg:py-10">
        <section className="min-w-0 text-white">
          <SoftwareOwnerMark light />

          <p className="mt-7 hidden text-xs font-medium uppercase tracking-[0.2em] text-slate-400 sm:block">Inteligencia para tu gestión</p>
          <h1 className="mt-3 hidden text-3xl font-semibold leading-tight tracking-tight text-white sm:block lg:whitespace-nowrap lg:text-4xl">
            {title}
          </h1>

          {subtitle ? <p className="mt-3 hidden max-w-[420px] text-base font-medium leading-7 text-cyan-300 sm:block">{subtitle}</p> : null}

          {description ? <p className="mt-4 hidden max-w-[420px] text-sm leading-6 text-slate-300">{description}</p> : null}

          <div className="mt-6 hidden flex-wrap gap-x-5 gap-y-3 border-t border-white/10 pt-5 sm:flex">
            {[{ name: 'Finanzas', Icon: Wallet }, { name: 'Ventas', Icon: BarChart3 }, { name: 'Compras', Icon: ShoppingCart }, { name: 'Stock', Icon: Boxes }].map(({ name, Icon }) => (
              <span
                key={name}
                className="inline-flex items-center gap-2 text-sm text-slate-300"
              >
                <Icon aria-hidden="true" className="h-4 w-4 text-cyan-400" />{name}
              </span>
            ))}
          </div>

        </section>

        <div className="flex justify-center lg:justify-end">
          {children}
        </div>
      </main>
      <footer className="relative px-6 pb-4 text-center text-xs text-slate-400">Tecnología Multisoft · Informes Gerenciales</footer>
    </div>
  );
}
