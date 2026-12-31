'use client';

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/components/ui/use-toast';
import { supabase } from '@/lib/customSupabaseClient';
import { validarAjustes } from '@/lib/tienda/ajustes';

const COLUMNAS = 'transfer_enabled, transfer_alias, transfer_holder, transfer_cbu, transfer_bank, transfer_discount_pct, transfer_discount_min_units, sales_email, seller_name, seller_tax_id, seller_address, contact_email';
// A dónde va la plata: si cambia algo de esto, se confirma antes de guardar.
const DE_LA_CUENTA = ['transfer_alias', 'transfer_holder', 'transfer_cbu'];

export default function Ajustes() {
  const { toast } = useToast();
  const [guardado, setGuardado] = useState(null);
  const [f, setF] = useState(null);
  const [errores, setErrores] = useState({});
  const [aConfirmar, setAConfirmar] = useState(null);
  const [confirmando, setConfirmando] = useState(false);   // aparte: el cuadro conserva los datos mientras se cierra
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState('');

  useEffect(() => {
    supabase.from('store_settings').select(COLUMNAS).eq('id', 1).single().then(({ data, error }) => {
      if (error) { setFallo(error.message); return; }
      setGuardado(data); setF(data);
    });
  }, []);

  if (fallo) return <p role="alert" className="text-sm text-red-600">No se pudieron cargar los ajustes: {fallo}</p>;
  if (!f) return <p role="status" className="text-sm text-stone-500">Cargando…</p>;

  const set = (campo) => (e) => {
    const valor = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setF((p) => ({ ...p, [campo]: valor }));
    setErrores((p) => ({ ...p, [campo]: undefined }));
  };

  const guardar = async (fila) => {
    setOcupado(true);
    const { data, error } = await supabase.from('store_settings').update(fila).eq('id', 1).select(COLUMNAS).single();
    setOcupado(false); setConfirmando(false);
    if (error) { toast({ variant: 'destructive', title: 'No se pudo guardar', description: error.message }); return; }
    setGuardado(data); setF(data);
    toast({ title: 'Ajustes guardados' });
  };

  const enviar = (e) => {
    e.preventDefault();
    const { errores: errs, fila } = validarAjustes(f);
    setErrores(errs);
    if (Object.keys(errs).length) return;
    if (DE_LA_CUENTA.some((k) => fila[k] !== guardado[k])) { setAConfirmar(fila); setConfirmando(true); return; }
    guardar(fila);
  };

  const campo = (id, etiqueta, props = {}) => (
    <div className={props.ancho}>
      <label htmlFor={id} className="block text-sm font-medium text-stone-700 mb-1">{etiqueta}</label>
      <input id={id} value={f[id]} onChange={set(id)} aria-invalid={!!errores[id]} {...props.input}
        className={`w-full rounded-lg border px-3 py-2 text-sm ${errores[id] ? 'border-red-400' : 'border-stone-300'}`} />
      {errores[id] && <p className="mt-1 text-xs text-red-600">{errores[id]}</p>}
    </div>
  );

  return (
    <form onSubmit={enviar} noValidate className="max-w-2xl space-y-8">
      <fieldset className="space-y-4">
        <legend className="font-serif font-bold text-lg text-stone-800 mb-3">Transferencia bancaria</legend>
        <label className="flex items-center gap-2 text-sm text-stone-700">
          <input type="checkbox" checked={f.transfer_enabled} onChange={set('transfer_enabled')} className="h-4 w-4 accent-amber-800" />
          Ofrecer en el checkout
        </label>
        <div className="grid sm:grid-cols-2 gap-4">
          {campo('transfer_alias', 'Alias', { input: { maxLength: 20, autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false } })}
          {campo('transfer_holder', 'Titular', { input: { maxLength: 100 } })}
          {campo('transfer_cbu', 'CBU / CVU', { input: { inputMode: 'numeric', maxLength: 30 } })}
          {campo('transfer_bank', 'Banco o billetera', { input: { maxLength: 60 } })}
          {campo('transfer_discount_pct', 'Descuento (%)', { input: { type: 'number', min: 0, max: 50, step: 1 } })}
          {campo('transfer_discount_min_units', 'Descuento desde (unidades)', { input: { type: 'number', min: 1, max: 50, step: 1 } })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="font-serif font-bold text-lg text-stone-800 mb-3">Avisos de venta</legend>
        {campo('sales_email', 'Correo que recibe los avisos', { input: { type: 'email', maxLength: 200 } })}
      </fieldset>

      <fieldset>
        <legend className="font-serif font-bold text-lg text-stone-800 mb-3">Datos legales del vendedor</legend>
        <div className="grid sm:grid-cols-2 gap-4">
          {campo('seller_name', 'Titular', { input: { maxLength: 120 } })}
          {campo('seller_tax_id', 'CUIT', { input: { inputMode: 'numeric', maxLength: 20 } })}
          {campo('seller_address', 'Domicilio', { input: { maxLength: 200 } })}
          {campo('contact_email', 'Correo de atención', { input: { type: 'email', maxLength: 200 } })}
        </div>
      </fieldset>

      <Button type="submit" disabled={ocupado} className="bg-stone-900 text-white hover:bg-stone-800">{ocupado ? 'Guardando…' : 'Guardar'}</Button>

      <AlertDialog open={confirmando} onOpenChange={setConfirmando}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar cuenta de cobro</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <dl className="space-y-1 text-sm text-stone-700 [overflow-wrap:anywhere]">
                <div><dt className="inline text-stone-500">Alias: </dt><dd className="inline font-semibold">{aConfirmar?.transfer_alias || '—'}</dd></div>
                <div><dt className="inline text-stone-500">CBU / CVU: </dt><dd className="inline font-semibold">{aConfirmar?.transfer_cbu || '—'}</dd></div>
                <div><dt className="inline text-stone-500">Titular: </dt><dd className="inline font-semibold">{aConfirmar?.transfer_holder || '—'}</dd></div>
              </dl>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Revisar</AlertDialogCancel>
            <AlertDialogAction onClick={() => guardar(aConfirmar)} className="bg-stone-900 text-white hover:bg-stone-800">Guardar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
