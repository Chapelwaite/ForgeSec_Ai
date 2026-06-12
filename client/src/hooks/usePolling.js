import { useEffect, useRef } from 'react';

// Calls `fn` every `interval` ms while `enabled` is true. Cleans up on unmount
// or when disabled. Used to poll running scans/imports.
export function usePolling(fn, interval = 2500, enabled = true) {
  const saved = useRef(fn);
  useEffect(() => {
    saved.current = fn;
  }, [fn]);

  useEffect(() => {
    if (!enabled) return undefined;
    const id = setInterval(() => saved.current && saved.current(), interval);
    return () => clearInterval(id);
  }, [interval, enabled]);
}
