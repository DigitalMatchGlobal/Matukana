import React from 'react';

export default function PaginaLegal({ titulo, children }) {
  return (
    <section className="pt-32 pb-24 px-4 bg-stone-50 min-h-[70vh]">
      <div className="container mx-auto max-w-2xl">
        <h1 className="text-3xl md:text-4xl font-serif font-bold text-amber-900 mb-8">{titulo}</h1>
        <div className="space-y-7 text-stone-600 leading-relaxed [overflow-wrap:anywhere]">{children}</div>
      </div>
    </section>
  );
}

export const Bloque = ({ titulo, children }) => (
  <div>
    <h2 className="font-serif font-bold text-lg text-stone-800 mb-2">{titulo}</h2>
    <div className="space-y-2">{children}</div>
  </div>
);
