import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { Brand } from './AppLayout';
import { PageSkeleton } from '../../shared/components/Feedback';
export function AuthLayout() {
  return (
    <main className="auth-layout">
      <div className="auth-visual">
        <Brand />
        <div className="visual-copy">
          <div className="eyebrow">Every day, a little progress.</div>
          <h2>
            Clarity in
            <br />
            every reading.
          </h2>
          <p>A calm, private space for your personal glucose journal.</p>
        </div>
        <div className="visual-orb" aria-hidden="true" />
        <div className="visual-orb orb-two" aria-hidden="true" />
        <div className="visual-decoration glass" aria-hidden="true">
          <span>✦</span> A moment for you.
        </div>
      </div>
      <section className="auth-content">
        <Suspense fallback={<PageSkeleton />}>
          <Outlet />
        </Suspense>
      </section>
    </main>
  );
}
