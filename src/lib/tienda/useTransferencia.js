'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/customSupabaseClient';
import { aTransferencia, leerTransferencia } from '@/lib/tienda/ajustes';

// Datos para transferir según están AHORA en la base (lo que Agus guardó en /admin).
export function useTransferencia() {
  const [t, setT] = useState({ ...aTransferencia(null), cargando: true });
  const recargar = useCallback(() => leerTransferencia(supabase)
    .then((datos) => setT({ ...datos, cargando: false }))
    .catch(() => setT({ ...aTransferencia(null), cargando: false })), []);
  useEffect(() => { recargar(); }, [recargar]);
  return [t, recargar];
}
