import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
};

export default function Button({
  as: Comp = 'button',
  variant = 'primary',
  size,
  loading = false,
  disabled = false,
  className = '',
  children,
  icon: Icon,
  ...props
}) {
  const cls = `${VARIANTS[variant] || 'btn-primary'} ${size === 'sm' ? 'btn-sm' : ''} ${className}`;
  return (
    <Comp className={cls} disabled={disabled || loading} {...props}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className="h-4 w-4" /> : null}
      {children}
    </Comp>
  );
}
