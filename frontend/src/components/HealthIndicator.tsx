import { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';

export default function HealthIndicator() {
  const [ok, setOk] = useState<boolean | null>(null);

  useEffect(() => {
    apiFetch<{ ok: boolean }>('/healthz')
      .then((data) => setOk(data.ok))
      .catch(() => setOk(false));
  }, []);

  return (
    <span data-testid="hello-display" className="text-xs text-stone-400">
      ok: {ok === null ? '...' : String(ok)}
    </span>
  );
}
