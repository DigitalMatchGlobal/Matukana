'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp } from 'lucide-react';

// Botón flotante para volver al tope. Aparece recién después de bajar un buen
// trecho: arriba de todo sería ruido. El Footer ya tiene su propio "subir": cuando
// el footer entra en pantalla esta flecha se esconde y le deja el lugar, para que
// no queden dos flechas iguales una al lado de la otra.
const UMBRAL = 700;

export default function VolverArriba() {
  const [bajo, setBajo] = useState(false);
  const [enFooter, setEnFooter] = useState(false);

  useEffect(() => {
    const onScroll = () => setBajo(window.scrollY > UMBRAL);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const footer = document.querySelector('footer');
    if (!footer) return;
    const obs = new IntersectionObserver(([e]) => setEnFooter(e.isIntersecting));
    obs.observe(footer);
    return () => obs.disconnect();
  }, []);

  const visible = bajo && !enFooter;

  const subir = () => {
    // Quien pidió "reducir movimiento" en su sistema no tiene que ver el desplazamiento animado.
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reducido ? 'auto' : 'smooth' });
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          onClick={subir}
          initial={{ opacity: 0, y: 12, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.9 }}
          transition={{ duration: 0.2 }}
          aria-label="Volver arriba"
          // El max() respeta la barra de gestos del iPhone (safe-area).
          className="fixed right-5 z-40 bottom-[max(1.25rem,env(safe-area-inset-bottom))] flex h-12 w-12 items-center justify-center rounded-full bg-amber-800 text-white shadow-lg shadow-amber-900/20 transition-colors hover:bg-amber-900 print:hidden"
        >
          <ArrowUp size={20} />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
