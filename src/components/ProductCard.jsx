'use client';

import Image from 'next/image';
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { MessageCircle, Star, Leaf, RotateCw, Info, X, Sparkles, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/customSupabaseClient';
import { useToast } from '@/components/ui/use-toast';
import { getOptimizedImage } from '@/lib/utils'; // IMPORTANTE: Importamos la utilidad
import { useCarrito } from '@/components/tienda/CarritoProvider';
import { formatARS } from '@/lib/tienda/dinero';
import { detalleKit, esKit } from '@/lib/tienda/kits';

const ProductCard = ({ product, catalogo }) => {
  const kit = esKit(product) ? detalleKit(product, catalogo) : null;
  const { toast } = useToast();
  const { agregar } = useCarrito();
  const [isFlipped, setIsFlipped] = useState(false);

  // Se vende sólo si tiene precio numérico: el que se muestra es el mismo que se cobra.
  const comprable = Number(product.price_ars) > 0 && product.is_active !== false;

  // Aseguramos la URL optimizada aquí mismo (ancho 500px es perfecto para cards)
  const imageUrl = product.images && product.images.length > 0 
    ? getOptimizedImage(product.images[0], 500) 
    : null;

  const handleConsult = async (e) => {
    e.stopPropagation();
    const message = encodeURIComponent(`Hola! Me interesa el producto: ${product.name}`);
    window.open(`https://wa.me/5493874833177?text=${message}`, '_blank');
    
    try {
        await supabase.from('inquiries').insert([{ type: 'product', item_name: product.name, status: 'new' }]);
    } catch(err) { console.error(err); }
  };

  return (
    <div className="group h-[580px] perspective-1000 relative"> 

      {kit && (
        <div className={`absolute left-4 z-20 bg-amber-800 text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-md ${product.featured ? 'top-12' : 'top-4'}`}>
          Kit · {kit.unidades} productos
        </div>
      )}

      {product.featured && (
        <div className="absolute top-4 left-4 z-20 bg-amber-400 text-amber-900 text-[10px] font-bold px-2.5 py-1 rounded-full shadow-md flex items-center gap-1">
          <Star size={10} fill="currentColor" /> Destacado
        </div>
      )}
      
      <motion.div
        initial={false}
        animate={{ rotateY: isFlipped ? 180 : 0 }}
        transition={{ duration: 0.6, type: "spring", stiffness: 260, damping: 20 }}
        className="relative w-full h-full preserve-3d"
        style={{ transformStyle: 'preserve-3d' }}
      >
        
        {/* ================= FRENTE ================= */}
        <div className="absolute inset-0 backface-hidden bg-white rounded-2xl border border-stone-100 shadow-sm hover:shadow-xl transition-shadow duration-300 flex flex-col overflow-hidden">
          
          {product.details && (
            <button 
                onClick={() => setIsFlipped(true)}
                className="absolute top-4 right-4 z-10 bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold px-3 py-1 rounded-full shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Ver detalles"
            >
                <Info size={12} strokeWidth={2.5} /> Más info
            </button>
          )}

          {/* Imagen */}
          <div className="w-full h-72 shrink-0 bg-gradient-to-b from-stone-50 to-white flex items-center justify-center px-4 pb-3 pt-12 relative"> 
            {imageUrl ? (
              <div className="relative h-full w-full">
                <Image
                  src={imageUrl}
                  alt={product.name}
                  fill
                  sizes="(min-width: 1024px) 28vw, (min-width: 768px) 44vw, 90vw"
                  className="object-contain mix-blend-multiply transition-transform duration-700 group-hover:scale-105"
                />
              </div>
            ) : (
               <div className="flex flex-col items-center justify-center text-stone-300">
                 <Leaf size={40} />
               </div>
            )}
          </div>

          <div className="p-5 flex flex-col flex-1">
            <h3 className="text-xl font-serif font-bold text-amber-900 leading-tight mb-2">
                {product.slug ? (
                  <Link href={`/productos/${product.slug}`} className="hover:underline underline-offset-4 decoration-amber-300">
                    {product.name}
                  </Link>
                ) : product.name}
            </h3>
            
            <p className="text-stone-500 text-sm line-clamp-2 mb-3">
                {product.description}
            </p>

            {product.use_text && (
              <div className="mt-auto mb-4 flex items-start gap-2 p-3 bg-stone-50/80 rounded-lg border border-stone-100">
                <Leaf size={14} className="text-green-600 mt-1 shrink-0 fill-green-50" />
                <p className="text-xs text-stone-600 leading-relaxed">
                  <span className="font-bold text-stone-700">Uso: </span>
                  <span className="italic">{product.use_text}</span>
                </p>
              </div>
            )}
            
            <div className="flex items-center justify-between pt-3 border-t border-stone-100 mt-auto">
              <div className="flex flex-col">
                  <span className="text-[10px] uppercase tracking-wider text-stone-400 font-medium">
                    {kit?.ahorro > 0 ? <span className="text-emerald-700 font-bold whitespace-nowrap">Ahorrás {formatARS(kit.ahorro)}</span> : 'Precio'}
                  </span>
                  <span className="text-xl font-bold text-amber-900">
                    {comprable ? formatARS(product.price_ars) : product.price}
                  </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConsult}
                  aria-label={`Consultar por ${product.name} por WhatsApp`}
                  title="Consultar por WhatsApp"
                  className="h-9 w-9 shrink-0 rounded-full border-2 border-green-200 text-green-700 hover:bg-green-50 hover:border-green-400 flex items-center justify-center transition-colors active:scale-95"
                >
                  <MessageCircle size={16} />
                </button>
                {comprable && (
                  <Button
                    onClick={(e) => { e.stopPropagation(); agregar(product, 1); }}
                    size="sm"
                    className="bg-amber-800 hover:bg-amber-900 text-white rounded-full px-4 shadow-lg shadow-amber-900/10 transition-transform active:scale-95"
                  >
                    <ShoppingBag size={15} className="mr-1.5" /> Agregar
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ================= REVERSO ================= */}
        <div 
            className="absolute inset-0 backface-hidden bg-stone-100 rounded-2xl border border-stone-200 shadow-inner p-6 flex flex-col text-center"
            style={{ transform: 'rotateY(180deg)', backfaceVisibility: 'hidden' }}
        >
            <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none">
                <Leaf size={200} />
            </div>

            <button 
                onClick={() => setIsFlipped(false)}
                className="absolute top-4 right-4 p-2 text-stone-400 hover:text-stone-600 hover:bg-stone-200/50 rounded-full transition-colors z-20"
            >
                <X size={20} />
            </button>

            <div className="relative z-10 flex flex-col h-full justify-center pt-8">
                <div className="mb-4">
                    <span className="inline-block p-2 bg-amber-200/50 rounded-full text-amber-800 mb-2">
                        <Sparkles size={20} />
                    </span>
                    <h4 className="font-serif text-lg font-bold text-amber-900">Detalles & Secretos</h4>
                    <div className="h-0.5 w-12 bg-amber-300 mx-auto rounded-full mt-2"></div>
                </div>

                <div className="overflow-y-auto max-h-[280px] px-2 custom-scrollbar text-left">
                    <p className="text-stone-700 text-sm leading-relaxed whitespace-pre-wrap">
                        {product.details || "Información adicional no disponible."}
                    </p>
                </div>

                <button 
                    onClick={() => setIsFlipped(false)}
                    className="mt-auto text-xs font-bold text-amber-900 flex items-center justify-center gap-1 hover:underline pt-4"
                >
                    <RotateCw size={12} /> Volver al producto
                </button>
            </div>
        </div>

      </motion.div>
    </div>
  );
};

export default ProductCard;