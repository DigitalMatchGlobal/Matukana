'use client';

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { supabase } from '@/lib/customSupabaseClient';

// Solicitudes del botón de arrepentimiento sin resolver. Si no hay, no ocupa lugar.
export default function Arrepentimientos() {
  const { toast } = useToast();
  const [filas, setFilas] = useState([]);

  const cargar = () => supabase.from('withdrawals').select('*').eq('status', 'new').order('created_at')
    .then(({ data }) => setFilas(data || []));
  useEffect(() => { cargar(); }, []);

  const resolver = async (id) => {
    const { error } = await supabase.from('withdrawals').update({ status: 'done' }).eq('id', id);
    if (error) toast({ variant: 'destructive', title: 'No se pudo actualizar', description: error.message });
    cargar();
  };

  if (!filas.length) return null;
  return (
    <div className="rounded-xl border-2 border-red-200 bg-red-50 p-4">
      <h3 className="font-bold text-red-900 mb-2">Arrepentimientos sin resolver ({filas.length})</h3>
      <ul className="space-y-2">
        {filas.map((s) => (
          <li key={s.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-white border border-red-100 p-3 text-sm">
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <p className="font-semibold text-stone-800">{s.code} · {s.name}</p>
              <p className="text-stone-600"><a className="underline" href={'mailto:' + s.email}>{s.email}</a>{s.order_number && ` · ${s.order_number}`} · {new Date(s.created_at).toLocaleString('es-AR')}</p>
              {s.message && <p className="text-stone-500 mt-1">{s.message}</p>}
            </div>
            <Button size="sm" variant="outline" onClick={() => resolver(s.id)}>Resuelto</Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
