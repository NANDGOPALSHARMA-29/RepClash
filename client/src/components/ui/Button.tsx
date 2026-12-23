import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-lime text-canvas font-semibold hover:bg-lime-hover active:scale-[0.99] shadow-[0_0_24px_-8px_rgba(200,255,0,0.45)]',
  secondary:
    'bg-surface-raised text-ink border border-line-strong hover:bg-surface-hover hover:border-ink-muted',
  ghost: 'text-ink-secondary hover:text-ink hover:bg-surface-raised',
  danger:
    'bg-status-danger/10 text-status-danger border border-status-danger/30 hover:bg-status-danger/20',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-sm rounded-lg gap-1.5',
  md: 'h-11 px-5 text-sm rounded-xl gap-2',
  lg: 'h-13 px-7 text-base rounded-xl gap-2.5',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={[
        'inline-flex items-center justify-center whitespace-nowrap transition-all duration-150 cursor-pointer',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime',
        'disabled:opacity-50 disabled:pointer-events-none',
        variantClasses[variant],
        'ui-button ui-' + variant,
        sizeClasses[size],
        fullWidth ? 'w-full' : '',
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </button>
  );
}
