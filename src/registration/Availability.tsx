import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { request, type Status, type Meta } from './api';

function useResource<T>(path: string) {
  const [data, setData] = useState<T>();
  const [failed, setFailed] = useState(false);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let current: AbortController | undefined;
    function load() {
      if (document.hidden && current) return;
      current?.abort();
      const controller = (current = new AbortController());
      request<T>(path, {
        signal: controller.signal,
        cache: revision ? 'reload' : 'default',
      })
        .then((value) => {
          if (!controller.signal.aborted) {
            setData(value);
            setFailed(false);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setFailed(true);
        });
    }
    load();
    window.addEventListener('focus', load);
    document.addEventListener('visibilitychange', load);
    return () => {
      current?.abort();
      window.removeEventListener('focus', load);
      document.removeEventListener('visibilitychange', load);
    };
  }, [path, revision]);
  const retry = useCallback(() => refresh((n) => n + 1), []);
  return { data, failed, retry };
}
const Availability = createContext<ReturnType<
  typeof useResource<Status>
> | null>(null);
export const useStatus = () => useContext(Availability)!;
export const useCatalogue = () => useResource<Meta>('/api/registrations/meta');

export function RegistrationProvider({ children }: { children: ReactNode }) {
  const status = useResource<Status>('/api/status');
  return (
    <Availability.Provider value={status}>
      {status.data?.maintenance_mode && (
        <div
          role="alert"
          style={{
            position: 'fixed',
            bottom: 0,
            insetInline: 0,
            zIndex: 10001,
            background: '#631c27',
            textAlign: 'center',
            padding: '6px 10px',
            color: '#fff0cd',
            pointerEvents: 'none',
          }}
        >
          Maintenance in progress · Registration is temporarily paused
        </div>
      )}
      {children}
    </Availability.Provider>
  );
}
