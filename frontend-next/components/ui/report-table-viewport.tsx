import type { CSSProperties, ReactNode } from 'react';
import styles from './report-table-viewport.module.css';

export function ReportTableViewport({ children, label = 'Resultados del informe', minWidth = 0 }: {
  children: ReactNode;
  label?: string;
  minWidth?: number;
}) {
  return (
    <div className={styles.viewport} role="region" aria-label={label} tabIndex={0} style={{ '--report-min-width': `${minWidth}px` } as CSSProperties}>
      {children}
    </div>
  );
}
