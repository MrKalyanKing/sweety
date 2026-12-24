import type { ReactNode } from 'react';
import Skeleton from 'react-loading-skeleton';
export function ErrorBanner({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="error-banner">
      {children}
    </div>
  );
}
export function PageSkeleton() {
  return (
    <section aria-busy="true" aria-label="Loading page" className="page">
      <Skeleton width={180} height={24} />
      <Skeleton width={300} height={45} />
      <div className="stat-grid">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={115} />
        ))}
      </div>
      <Skeleton height={260} />
    </section>
  );
}
export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">✦</span>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}
