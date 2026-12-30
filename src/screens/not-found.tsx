import { Link } from 'react-router-dom';
import { buttonClass, Panel } from '@/components/ui';

/** Explicit not-found screen instead of a silent redirect to the dashboard (FLOW-003). */
export function NotFoundScreen() {
  return (
    <Panel className="mx-auto max-w-lg px-6 py-12 text-center">
      <h1 className="text-xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 text-xs leading-relaxed text-muted">
        We couldn&rsquo;t find that page. Check the address, or head back to your dashboard.
      </p>
      <Link to="/" className={buttonClass('primary', 'sm', 'mt-5 justify-center')}>
        Go to dashboard
      </Link>
    </Panel>
  );
}

/**
 * Mock mode has no media library backend; explain the difference instead of silently redirecting
 * to the dashboard (FLOW-003, CONSIST-004).
 */
export function MockMediaUnavailable() {
  return (
    <Panel className="mx-auto max-w-lg px-6 py-12 text-center">
      <h1 className="text-xl font-semibold tracking-tight">Media library</h1>
      <p className="mt-2 text-xs leading-relaxed text-muted">
        The media library needs the local backend. Everything else works in demo mode.
      </p>
      <Link to="/" className={buttonClass('primary', 'sm', 'mt-5 justify-center')}>
        Go to dashboard
      </Link>
    </Panel>
  );
}
