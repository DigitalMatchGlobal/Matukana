import React from 'react';

// Un campo de formulario con su etiqueta, ayuda y error, bien enlazados para lectores de
// pantalla: el error se anuncia (aria-describedby) y el campo se marca inválido (aria-invalid).
const base =
  'w-full px-4 py-3 bg-white border-2 rounded-xl text-base sm:text-sm text-stone-900 placeholder:text-stone-400 outline-none transition-colors focus:border-amber-700 disabled:bg-stone-100 disabled:text-stone-500';

export default function Campo({ id, label, error, ayuda, requerido = false, className = '', children }) {
  const descripcion = [ayuda && `${id}-ayuda`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-stone-700 mb-1.5">
        {label}
        {requerido ? <span className="text-amber-700" aria-hidden="true"> *</span> : <span className="text-stone-400 font-normal"> (opcional)</span>}
      </label>
      {typeof children === 'function'
        ? children({ id, 'aria-invalid': !!error || undefined, 'aria-describedby': descripcion, className: `${base} ${error ? 'border-red-300 bg-red-50/40' : 'border-stone-200'}` })
        : children}
      {ayuda && !error && <p id={`${id}-ayuda`} className="mt-1.5 text-xs text-stone-500">{ayuda}</p>}
      {error && <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
