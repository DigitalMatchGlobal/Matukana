'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  LADO_SALIDA, ESCALA_MIN, ESCALA_MAX,
  escalaLlenar, limitarEscala, limitarCorrimiento, rectanguloDibujo,
} from '@/lib/admin/encuadre';

// Editor de encuadre, portado de POV Store (ImageFramingModal). La foto se acomoda en un cuadrado
// con fondo blanco y se exporta a 1200x1200. Sin selector de color de fondo: las tarjetas mezclan
// la foto con el fondo claro (mix-blend-multiply) y cualquier otro color quedaría como un recuadro.
const INICIAL = { escala: 1, x: 0, y: 0 };

export default function EncuadreImagen({ url, onCerrar, onGuardar }) {
  // La foto se baja como blob: así el canvas puede exportarla aunque venga de otro dominio.
  const [foto, setFoto] = useState(null); // { src, img, w, h }
  const [ajuste, setAjuste] = useState(INICIAL);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);
  const arrastre = useRef(null);

  useEffect(() => {
    let vivo = true;
    let src = null;
    (async () => {
      try {
        const res = await fetch(url, { mode: 'cors', cache: 'reload' });
        if (!res.ok) throw new Error(String(res.status));
        src = URL.createObjectURL(await res.blob());
        const img = new window.Image();
        img.src = src;
        await img.decode();
        if (vivo) setFoto({ src, img, w: img.naturalWidth, h: img.naturalHeight });
      } catch {
        if (vivo) setError('No pudimos abrir esta foto. Borrala y volvé a subirla desde tu dispositivo.');
      }
    })();
    return () => {
      vivo = false;
      if (src) URL.revokeObjectURL(src);
    };
  }, [url]);

  const empezar = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    arrastre.current = { cx: e.clientX, cy: e.clientY, x: ajuste.x, y: ajuste.y };
  };
  const mover = (e) => {
    const a = arrastre.current;
    if (!a) return;
    const { width, height } = e.currentTarget.getBoundingClientRect();
    const x = limitarCorrimiento(a.x + ((e.clientX - a.cx) / width) * 100);
    const y = limitarCorrimiento(a.y + ((e.clientY - a.cy) / height) * 100);
    setAjuste((v) => ({ ...v, x, y }));
  };
  const soltar = () => { arrastre.current = null; };
  const conTeclado = (e) => {
    const paso = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key];
    if (!paso) return;
    e.preventDefault();
    setAjuste((v) => ({ ...v, x: limitarCorrimiento(v.x + paso[0]), y: limitarCorrimiento(v.y + paso[1]) }));
  };
  const zoom = (escala) => setAjuste((v) => ({ ...v, escala: limitarEscala(escala) }));

  const guardar = async () => {
    setGuardando(true);
    setError(null);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = LADO_SALIDA;
      canvas.height = LADO_SALIDA;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, LADO_SALIDA, LADO_SALIDA);
      ctx.imageSmoothingQuality = 'high';
      const r = rectanguloDibujo({ w: foto.w, h: foto.h, ...ajuste });
      ctx.drawImage(foto.img, r.dx, r.dy, r.ancho, r.alto);
      // Calidad 82: la regla de la casa para imágenes.
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
      if (!blob) throw new Error('sin blob');
      await onGuardar(blob);
      onCerrar();
    } catch (err) {
      console.error('Error guardando el encuadre:', err);
      setError('No se pudo guardar el encuadre. Probá de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  const boton = 'h-9 w-9 shrink-0 rounded-lg border border-stone-200 bg-white text-stone-700 flex items-center justify-center hover:bg-stone-100';

  return (
    <Dialog open onOpenChange={(abierto) => { if (!abierto && !guardando) onCerrar(); }}>
      <DialogContent className="max-w-md bg-white max-h-[92vh] overflow-y-auto" data-testid="encuadre">
        <DialogHeader>
          <DialogTitle className="text-lg font-serif text-amber-900">Encuadrar foto</DialogTitle>
          <DialogDescription>Arrastrá la foto y ajustá el tamaño.</DialogDescription>
        </DialogHeader>

        <div
          role="application"
          aria-label="Posición de la foto"
          tabIndex={0}
          onPointerDown={empezar}
          onPointerMove={mover}
          onPointerUp={soltar}
          onPointerCancel={soltar}
          onKeyDown={conTeclado}
          className="relative mx-auto w-full max-w-[360px] aspect-square overflow-hidden rounded-2xl border-2 border-stone-300 bg-white cursor-grab active:cursor-grabbing select-none touch-none"
        >
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={foto.src}
              alt=""
              draggable={false}
              className="h-full w-full object-contain pointer-events-none"
              style={{ transform: `translate(${ajuste.x}%, ${ajuste.y}%) scale(${ajuste.escala})` }}
            />
          ) : !error && (
            <div className="h-full flex items-center justify-center text-stone-400"><Loader2 className="animate-spin" /></div>
          )}
          <div className="pointer-events-none absolute inset-[5%] rounded-xl border-2 border-dashed border-amber-500/60" />
        </div>

        <div className="flex items-center gap-2">
          <button type="button" className={boton} onClick={() => zoom(ajuste.escala - 0.05)} aria-label="Achicar"><Minus size={16} /></button>
          <input
            type="range" min={ESCALA_MIN} max={ESCALA_MAX} step="0.01" value={ajuste.escala}
            onChange={(e) => zoom(Number(e.target.value))}
            aria-label="Tamaño de la foto" className="flex-1 accent-amber-700"
          />
          <button type="button" className={boton} onClick={() => zoom(ajuste.escala + 0.05)} aria-label="Agrandar"><Plus size={16} /></button>
          <span className="w-12 text-right text-xs tabular-nums text-stone-600">{Math.round(ajuste.escala * 100)}%</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" disabled={!foto} onClick={() => setAjuste(INICIAL)}>Foto entera</Button>
          <Button type="button" variant="outline" disabled={!foto} onClick={() => setAjuste({ ...INICIAL, escala: escalaLlenar(foto.w, foto.h) })}>Llenar cuadro</Button>
        </div>

        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">{error}</p>}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCerrar} disabled={guardando}>Cancelar</Button>
          <Button type="button" onClick={guardar} disabled={!foto || guardando} className="bg-stone-900 hover:bg-stone-800 text-white">
            {guardando ? 'Guardando...' : 'Guardar encuadre'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
