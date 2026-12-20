import { Link, Outlet } from 'react-router-dom';
import { BrandMark } from '../ui/BrandMark';

export function AuthLayout() {
  return (
    <div className="min-h-svh flex flex-col bg-canvas text-ink">
      <header className="flex h-16 items-center justify-between px-4 sm:px-8 border-b border-line/70">
        <Link to="/" className="focus-visible:outline-2 focus-visible:outline-lime rounded-md">
          <BrandMark />
        </Link>
        <Link
          to="/"
          className="text-sm font-medium text-ink-secondary hover:text-lime transition-colors"
        >
          Back home
        </Link>
      </header>
      <main className="flex-1 flex items-center justify-center px-4 py-10 bg-[radial-gradient(ellipse_at_top,#192215,transparent_65%)]">
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
