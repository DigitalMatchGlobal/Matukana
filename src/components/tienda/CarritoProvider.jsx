'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/customSupabaseClient';
import { useToast } from '@/components/ui/use-toast';
import {
  CLAVE_CARRITO, agregar as _agregar, cambiarCantidad as _cambiar, quitar as _quitar,
  subtotal as _subtotal, cantidadTotal, unidadesEnvio, sueltos, deserializar, conciliar,
} from '@/lib/tienda/carrito';

const Ctx = createContext(null);

export function useCarrito() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCarrito va dentro de <CarritoProvider>');
  return c;
}

export default function CarritoProvider({ children }) {
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  // `listo` evita pintar "carrito vacío" en el primer render: el servidor no conoce el
  // localStorage, así que hasta montar no se sabe qué hay.
  const [listo, setListo] = useState(false);
  const [abierto, setAbierto] = useState(false);   // carrito lateral

  useEffect(() => {
    try { setItems(deserializar(window.localStorage.getItem(CLAVE_CARRITO))); } catch { /* sin storage: carrito en memoria */ }
    setListo(true);
    // Otra pestaña cambió el carrito: se refleja acá.
    const onStorage = (e) => { if (e.key === CLAVE_CARRITO) setItems(deserializar(e.newValue)); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const guardar = useCallback((nuevos) => {
    setItems(nuevos);
    try { window.localStorage.setItem(CLAVE_CARRITO, JSON.stringify(nuevos)); } catch { /* ídem */ }
  }, []);

  // Al agregar se abre el carrito lateral. Donde abrirlo estorbaría (checkout), avisa con un cartel.
  const agregar = useCallback((producto, cantidad = 1, { abrir = true } = {}) => {
    guardar(_agregar(items, producto, cantidad));
    if (abrir) setAbierto(true);
    else toast({ title: 'Agregado al pedido', description: producto.name, className: 'bg-stone-900 text-white border-stone-800' });
  }, [items, guardar, toast]);

  const cambiarCantidad = useCallback((id, n) => guardar(_cambiar(items, id, n)), [items, guardar]);
  const quitar = useCallback((id) => guardar(_quitar(items, id)), [items, guardar]);
  const vaciar = useCallback(() => guardar([]), [guardar]);

  /**
   * Compara el carrito con el catálogo de HOY. Se llama al abrir el carrito y el checkout:
   * lo que el cliente ve tiene que ser lo que se le va a cobrar. Devuelve qué cambió.
   */
  const conciliarConCatalogo = useCallback(async () => {
    if (!items.length) return [];
    const { data, error } = await supabase
      .from('products').select('id, slug, name, price_ars, images, is_active, kit_items').in('id', items.map((i) => i.productId));
    if (error || !data) return []; // sin red no se toca nada: el servidor igual recalcula todo
    const { items: nuevos, cambios } = conciliar(items, data);
    if (cambios.length) guardar(nuevos);
    return cambios;
  }, [items, guardar]);

  const valor = useMemo(() => ({
    items, listo, cantidad: cantidadTotal(items), subtotal: _subtotal(items),
    unidades: unidadesEnvio(items), unidadesSueltas: cantidadTotal(sueltos(items)), subtotalSuelto: _subtotal(sueltos(items)),
    hayKits: items.some((i) => i.kit),
    agregar, cambiarCantidad, quitar, vaciar, conciliarConCatalogo, abierto, setAbierto,
  }), [items, listo, abierto, agregar, cambiarCantidad, quitar, vaciar, conciliarConCatalogo]);

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
