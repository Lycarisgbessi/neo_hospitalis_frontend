import React, { useId } from 'react';
import { cn } from '../../lib/utils';

/**
 * Fix 9 (audit accessibilité) : associe un label à son champ via htmlFor/id.
 * Usage : <Field label="Nom complet"><Input value={...} onChange={...} /></Field>
 * L'id est généré automatiquement — les lecteurs d'écran associent enfin
 * le libellé au champ. Un hint optionnel est affiché sous le label.
 */
interface FieldProps {
  label: string;
  children: React.ReactElement;
  hint?: string;
  required?: boolean;
  className?: string;
}

export function Field({ label, children, hint, required, className }: FieldProps) {
  const id = useId();
  const child = React.Children.only(children);
  const fieldId = (child.props as { id?: string }).id ?? id;

  return (
    <div className={cn('w-full', className)}>
      <label
        htmlFor={fieldId}
        className="text-micro block mb-1.5"
      >
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>
      {React.isValidElement(child)
        ? React.cloneElement(child, { id: fieldId } as React.HTMLAttributes<HTMLElement>)
        : child}
      {hint && <p className="text-[11px] text-stone-400 mt-1">{hint}</p>}
    </div>
  );
}
