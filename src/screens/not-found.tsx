import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonClass } from '@/components/ui';
import { useDocumentTitle } from '@/lib/document-title';

export function NotFoundScreen() {
  useDocumentTitle('Page not found');
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <div className="max-w-sm text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-panel2 text-muted">
          <Compass className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-xl font-semibold tracking-tight">This page does not exist</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          The page you were looking for may have moved. Start from the home page or create a new video.
        </p>
        <div className="mt-4 flex justify-center gap-2">
          <Link to="/" className={buttonClass('primary', 'sm')}>Go home</Link>
          <Link to="/journey" className={buttonClass('secondary', 'sm')}>Create Video</Link>
        </div>
      </div>
    </div>
  );
}
