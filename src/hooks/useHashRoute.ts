import { useCallback, useEffect, useState } from 'react';

export type AppRoute = 'editor' | 'play' | 'official' | 'dashboard';

export function parseHashRoute(hash: string): AppRoute {
  const cleaned = hash.replace(/^#\/?/, '').split('?')[0].toLowerCase().trim();
  if (cleaned === 'play') return 'play';
  if (cleaned === 'official') return 'official';
  if (cleaned === 'dashboard') return 'dashboard';
  return 'editor';
}

export function buildRouteUrl(route: AppRoute): string {
  if (typeof window === 'undefined') return `/#/${route}`;
  return `${window.location.origin}${window.location.pathname}#/${route}`;
}

export function useHashRoute(): [AppRoute, (next: AppRoute) => void] {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseHashRoute(window.location.hash) : 'editor',
  );

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    const targetHash = `#/${next}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setRoute(next);
  }, []);

  return [route, navigate];
}
