'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCcw, Search, MessageSquare, Check, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { ESTADOS, filtrar, masConsultados, viejasSinCerrar } from '@/lib/admin/consultas';

const PAGINA = 20;
const TIPOS = { product: ['Producto', 'bg-amber-100 text-amber-800'], therapy: ['Terapia', 'bg-rose-100 text-rose-700'], experience: ['Experiencia', 'bg-indigo-100 text-indigo-700'] };
const ACCION = {
  new: { sigue: 'contacted', texto: 'Contactada', icono: Check },
  contacted: { sigue: 'completed', texto: 'Cerrar', icono: Check },
  completed: { sigue: 'new', texto: 'Reabrir', icono: RotateCcw },
};
const fecha = (iso) => new Date(iso).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const Etiqueta = ({ tipo }) => {
  const [nombre, color] = TIPOS[tipo] || ['Consulta', 'bg-stone-100 text-stone-600'];
  return <span className={'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ' + color}>{nombre}</span>;
};

export default function ConsultasManager({ consultas, cargando, onCambiarEstado, onCerrarVarias, onActualizar }) {
  const [estado, setEstado] = useState('new');
  const [tipo, setTipo] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [cuantas, setCuantas] = useState(PAGINA);
  const [confirmando, setConfirmando] = useState(false);

  useEffect(() => { setCuantas(PAGINA); }, [estado, tipo, busqueda]);

  const conteos = useMemo(() => Object.fromEntries(ESTADOS.map((e) => [e.id, filtrar(consultas, { estado: e.id }).length])), [consultas]);
  const visibles = useMemo(() => filtrar(consultas, { estado, tipo, busqueda }), [consultas, estado, tipo, busqueda]);
  const ranking = useMemo(() => masConsultados(consultas), [consultas]);
  const viejas = useMemo(() => viejasSinCerrar(consultas), [consultas]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-stone-800 flex items-center gap-2"><MessageSquare size={18} className="text-stone-400" /> Consultas</h3>
        <Button onClick={onActualizar} variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-full" aria-label="Actualizar consultas">
          <RefreshCcw size={14} className={cargando ? 'animate-spin text-stone-400' : 'text-stone-400'} />
        </Button>
      </div>

      {ranking.lista.length > 0 && (
        <section aria-label="Lo más consultado" className="rounded-xl border border-stone-200 bg-stone-50/60 p-4">
          <p className="text-xs font-medium text-stone-500 mb-3">Lo más consultado · últimos 30 días ({ranking.total})</p>
          <ol className="space-y-2">
            {ranking.lista.map((r) => (
              <li key={r.tipo + r.nombre}>
                <button type="button" onClick={() => { setEstado('todas'); setTipo(''); setBusqueda(r.nombre); }} className="w-full text-left group">
                  <span className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate text-stone-700 group-hover:text-amber-800">{r.nombre}</span>
                    <b className="tabular-nums text-stone-900">{r.veces}</b>
                  </span>
                  <span className="mt-1 block h-1 rounded-full bg-stone-200 overflow-hidden">
                    <span className="block h-full rounded-full bg-amber-500" style={{ width: `${(r.veces / ranking.lista[0].veces) * 100}%` }} />
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filtrar consultas">
        {ESTADOS.map((e) => (
          <button key={e.id} type="button" role="tab" aria-selected={estado === e.id} onClick={() => setEstado(e.id)}
            className={'px-3.5 py-1.5 rounded-full text-sm font-medium border transition-colors ' + (estado === e.id ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-600 border-stone-200 hover:border-stone-300')}>
            {e.label}<span className={'ml-1.5 text-xs font-bold ' + (estado === e.id ? 'text-amber-300' : 'text-stone-400')}>{conteos[e.id]}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre" aria-label="Buscar consultas"
            className="w-full pl-10 pr-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-base sm:text-sm outline-none focus:border-amber-700" />
        </div>
        <select value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo de consulta"
          className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-2.5 text-base sm:text-sm">
          <option value="">Todos los tipos</option>
          <option value="product">Productos</option>
          <option value="therapy">Terapias</option>
          <option value="experience">Experiencias</option>
        </select>
      </div>

      {viejas.length > 0 && (
        <div className="flex justify-end">
          <button type="button" onClick={() => setConfirmando(true)} className="text-sm text-amber-800 hover:underline">
            Cerrar las de más de 30 días ({viejas.length})
          </button>
        </div>
      )}

      {cargando && !consultas.length ? (
        <div className="py-12 flex justify-center" role="status" aria-label="Cargando"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-900" /></div>
      ) : visibles.length === 0 ? (
        <p className="py-10 text-center text-sm text-stone-500">No hay consultas en esta vista.</p>
      ) : (
        <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200" aria-label="Lista de consultas">
          {visibles.slice(0, cuantas).map((c) => {
            const a = ACCION[c.status] || ACCION.new;
            return (
              <li key={c.id} className="flex items-center gap-3 px-3 sm:px-4 py-2.5">
                <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-3">
                  <Etiqueta tipo={c.type} />
                  <p className="truncate text-sm font-medium text-stone-800 sm:flex-1">{c.item_name}</p>
                  <p className="text-xs text-stone-400 tabular-nums">{fecha(c.created_at)}</p>
                </div>
                <button type="button" onClick={() => onCambiarEstado(c.id, a.sigue)} aria-label={`${a.texto}: ${c.item_name}`}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-full border border-stone-200 px-3 h-9 min-w-9 text-xs font-medium text-stone-600 hover:border-amber-600 hover:text-amber-800">
                  <a.icono size={14} /><span className="hidden sm:inline">{a.texto}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {visibles.length > cuantas && (
        <div className="text-center">
          <Button variant="outline" onClick={() => setCuantas((n) => n + PAGINA)}>Ver más ({visibles.length - cuantas})</Button>
        </div>
      )}

      <AlertDialog open={confirmando} onOpenChange={setConfirmando}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Cerrar {viejas.length} consultas</AlertDialogTitle>
            <AlertDialogDescription>Las de más de 30 días pasan a Cerradas. No se borra ninguna y se pueden reabrir.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => onCerrarVarias(viejas.map((v) => v.id))} className="bg-amber-800 hover:bg-amber-900 text-white">Cerrar consultas</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
