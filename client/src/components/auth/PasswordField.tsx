import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
export function PasswordField({
  id,
  label = 'Password',
  value,
  onChange,
  signup = false,
}: {
  id: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  signup?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-xs font-medium uppercase tracking-wider text-ink-secondary"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          required
          minLength={signup ? 8 : 1}
          maxLength={signup ? 128 : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={signup ? 'new-password' : 'current-password'}
          placeholder={signup ? 'At least 8 characters' : 'Enter password'}
          className="w-full h-11 rounded-xl bg-surface-raised border border-line pl-3.5 pr-12 text-sm placeholder:text-ink-muted focus:border-lime"
        />
        <button
          type="button"
          className="absolute right-0 top-0 grid size-11 place-items-center text-ink-secondary hover:text-lime"
          aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}
