'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useInView } from 'framer-motion';
import { Sprout } from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import { supabase } from '@/lib/customSupabaseClient';

// initialProducts: lo que leyó el servidor (ver src/lib/catalogo.js). Si viene
// `null` la sección los pide sola. `as`: nivel del título; en la home es h2, en
// /productos es h1.
const Products = ({ initialProducts = null, as: Heading = 'h2', compact = false }) => {
  const ref = React.useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });
  const [products, setProducts] = useState(initialProducts ?? []);
  const [loading, setLoading] = useState(initialProducts === null);

  useEffect(() => {
    const fetchProducts = async () => {
      const pedir = (soloActivos) => {
        let q = supabase.from('products').select('*');
        if (soloActivos) q = q.eq('is_active', true);
        return q.order('featured', { ascending: false }).order('created_at', { ascending: false });
      };
      // Sólo los activos; si la columna todavía no existe (deploy antes que la migración), todos.
      let { data, error } = await pedir(true);
      if (error) ({ data, error } = await pedir(false));
      
      // Se vuelve a pedir siempre, aunque el servidor ya haya mandado datos:
      // la copia del servidor se renueva cada 60 s y así lo que Agus edita en
      // el panel se ve en el momento, no recién al minuto.
      if (!error && data) setProducts(data);
      setLoading(false);
    };

    fetchProducts();
  }, []);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.15
      }
    }
  };

  return (
    <section id="productos" className={`${compact ? "pt-6 pb-24" : "py-24"} px-4 bg-stone-50/50`} ref={ref}>
      <div className="container mx-auto max-w-7xl"> 
        
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          <div className="inline-flex items-center justify-center p-2 bg-amber-100/50 text-amber-800 rounded-full mb-4">
            <Sprout size={16} className="mr-2" />
            <span className="text-xs font-bold uppercase tracking-widest">100% Naturales & Artesanales</span>
          </div>

          <Heading className="text-4xl md:text-5xl font-serif font-bold text-amber-900 mb-6">
            Nuestros Productos
          </Heading>
          <p className="text-stone-600 text-lg max-w-2xl mx-auto leading-relaxed">
            Cada producto está elaborado artesanalmente con plantas recolectadas con respeto y preparadas con dedicación para tu bienestar.
          </p>
        </motion.div>

        {loading ? (
           <div className="flex justify-center py-20">
             <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-900"></div>
           </div>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate={isInView ? "visible" : "hidden"}
            className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 xl:gap-10" 
          >
            {products.map((product) => (
              <ProductCard key={product.id} product={product} catalogo={products} />
            ))}
          </motion.div>
        )}
      </div>
    </section>
  );
};

export default Products;