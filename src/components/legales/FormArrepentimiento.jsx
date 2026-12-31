'use client';

import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Campo from '@/components/tienda/Campo';

export default function FormArrepentimiento() {
  const [f, setF] = useState({ name: '', email: '', orderNumber: '', message: '' });
  const [errores, setErrores] = useState({});
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [codigo, setCodigo] = useState('');
  const set = (k) => (e) => { setF((p) => ({ ...p, [k]: e.target.value })); setErrores((p) => ({ ...p, [k]: undefined })); };

  const enviar = async (e) => {
    e.preventDefault();
    setEnviando(true); setAviso('');
    try {
      const r = await fetch('/api/arrepentimiento', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(f) });
      const j = await r.json();
      if (j.ok) setCodigo(j.code);
      else { setErrores(j.errores || {}); setAviso(j.message); }
    } catch { setAviso('Se cortó la conexión. Probá de nuevo o escribinos por WhatsApp.'); }
    setEnviando(false);
  };

  if (codigo) {
    return (
      <div role="status" className="rounded-2xl border border-green-200 bg-green-50 p-6 text-center">
        <CheckCircle2 className="mx-auto mb-3 text-green-700" size={32} />
        <p className="font-serif font-bold text-lg text-stone-800">Recibimos tu solicitud</p>
        <p className="mt-2 text-sm text-stone-600">Tu código de gestión es</p>
        <p className="my-2 text-2xl font-bold text-amber-900 tracking-wider" data-testid="codigo">{codigo}</p>
        <p className="text-sm text-stone-600">Guardalo. Te vamos a contactar para coordinar la devolución y el reintegro.</p>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} noValidate className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 space-y-4">
      <Campo id="name" label="Nombre y apellido" requerido error={errores.name}>
        {(p) => <input {...p} value={f.name} onChange={set('name')} autoComplete="name" maxLength={120} />}
      </Campo>
      <Campo id="email" label="Correo" requerido error={errores.email}>
        {(p) => <input {...p} type="email" value={f.email} onChange={set('email')} autoComplete="email" maxLength={200} />}
      </Campo>
      <Campo id="orderNumber" label="Número de pedido" ayuda="Empieza con MTK-">
        {(p) => <input {...p} value={f.orderNumber} onChange={set('orderNumber')} maxLength={40} />}
      </Campo>
      <Campo id="message" label="Comentario">
        {(p) => <textarea {...p} rows={3} value={f.message} onChange={set('message')} maxLength={1000} />}
      </Campo>
      {aviso && <p role="alert" className="text-sm text-red-600">{aviso}</p>}
      <Button type="submit" disabled={enviando} className="w-full bg-amber-800 hover:bg-amber-900 text-white rounded-full py-6 text-base">
        {enviando ? 'Enviando…' : 'Enviar solicitud'}
      </Button>
    </form>
  );
}
