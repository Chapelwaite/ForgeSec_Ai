import { useToastContext } from '../components/ui/Toast';

// Thin alias so pages can `import { useToast } from '../hooks/useToast'`.
export function useToast() {
  return useToastContext();
}
