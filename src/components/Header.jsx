'use client';

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, ShoppingBag } from "lucide-react";
import { useCarrito } from "@/components/tienda/CarritoProvider";

// Antes eran anclas de una sola página larga, con <button> + scroll a mano.
// Ahora las tres secciones principales son rutas reales (<a href>), que es lo
// que pidió Agus y lo único que los buscadores siguen. Sobre Agustín, Galería y
// Contacto siguen siendo secciones de la home (/#ancla funciona desde cualquier
// página; el desfase por el header fijo lo resuelve `scroll-margin-top` en CSS).
const navLinks = [
  { name: "Inicio", href: "/" },
  { name: "Productos", href: "/productos" },
  { name: "Terapias", href: "/terapias" },
  { name: "Experiencias", href: "/experiencias" },
  { name: "Sobre Agustín", href: "/#sobre-agustin" },
  { name: "Galería", href: "/#galeria" },
  { name: "Contacto", href: "/#contacto" },
];

const LOGO =
  "https://xwotrjojocxpjwalanqh.supabase.co/storage/v1/object/public/media/matukana/matukanaicon.png";

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const { cantidad, listo, setAbierto } = useCarrito();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    handleScroll();
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Se marca la sección actual sólo en las rutas propias. Los links con ancla
  // (/#contacto) no se marcan: estar en la home no dice cuál de ellos.
  const esActivo = (href) => !href.includes("#") && pathname === href;

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
        scrolled || isMenuOpen
          ? "bg-white/90 backdrop-blur-md shadow-sm border-b border-stone-200/50 py-3"
          : "bg-transparent py-5"
      }`}
    >
      {/* Disposición 954/2025: a la vista desde el primer acceso, con este texto y sin pasos previos.
          La norma no fija tamaño ni color: texto chico arriba a la derecha, que se va al hacer scroll
          (queda siempre en el pie). */}
      <div className={`container mx-auto flex justify-end px-4 ${scrolled || isMenuOpen ? 'hidden' : '-mt-4 mb-0.5'}`}>
        <Link href="/arrepentimiento" className="py-0.5 text-[9px] font-medium tracking-widest text-stone-500 underline decoration-stone-300 underline-offset-2 hover:text-amber-900">
          BOTÓN DE ARREPENTIMIENTO
        </Link>
      </div>
      <nav className="container mx-auto px-4">
        <div className="flex items-center justify-between">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
          >
            <Link
              href="/"
              onClick={() => setIsMenuOpen(false)}
              className="flex items-center gap-2 group"
              aria-label="Matukana — inicio"
            >
              <Image
                src={LOGO}
                alt="Logo Matukana"
                width={40}
                height={40}
                priority
                className="w-10 h-10 object-contain transition-transform duration-300 group-hover:scale-110"
              />
              <span className="text-xl font-bold tracking-wide text-amber-900">
                MATUKANA
              </span>
            </Link>
          </motion.div>

          {/* Desktop Navigation */}
          <motion.div
            className="hidden md:flex items-center gap-8"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            {navLinks.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                aria-current={esActivo(link.href) ? "page" : undefined}
                className={`relative group transition-colors duration-300 text-sm font-medium ${
                  esActivo(link.href)
                    ? "text-amber-900"
                    : "text-stone-700 hover:text-amber-900"
                }`}
              >
                {link.name}
                <span
                  className={`absolute -bottom-1 left-0 h-0.5 bg-amber-500 transition-all duration-300 ${
                    esActivo(link.href) ? "w-full" : "w-0 group-hover:w-full"
                  }`}
                ></span>
              </Link>
            ))}
          </motion.div>

          {/* Carrito: siempre visible, también en el celular */}
          <Link
            href="/carrito"
            // Abre el panel lateral; en /carrito y /checkout ya se está viendo el pedido.
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || ['/carrito', '/checkout'].includes(window.location.pathname)) return;
              e.preventDefault(); setAbierto(true);
            }}
            aria-label={cantidad ? `Carrito, ${cantidad} ${cantidad === 1 ? 'producto' : 'productos'}` : "Carrito"}
            className="relative ml-auto mr-1 md:ml-0 md:mr-0 h-11 w-11 inline-flex items-center justify-center text-stone-700 hover:text-amber-900 hover:bg-stone-100 rounded-full transition-colors"
          >
            <ShoppingBag size={22} />
            {listo && cantidad > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-700 text-white text-[10px] font-bold flex items-center justify-center">
                {cantidad}
              </span>
            )}
          </Link>

          {/* Mobile Menu Button */}
          <button
            className="md:hidden p-2 text-stone-700 hover:bg-stone-100 rounded-full transition-colors"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            aria-label="Abrir menú"
          >
            {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {/* Mobile Navigation */}
        <AnimatePresence>
          {isMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className="md:hidden overflow-hidden bg-white/90 backdrop-blur-xl border-t border-stone-100/50 mt-2 rounded-b-2xl shadow-xl"
            >
              <div className="flex flex-col p-4 space-y-2">
                {navLinks.map((link) => (
                  <Link
                    key={link.name}
                    href={link.href}
                    onClick={() => setIsMenuOpen(false)}
                    aria-current={esActivo(link.href) ? "page" : undefined}
                    className={`block w-full text-left py-3 px-4 rounded-lg transition-all duration-200 font-medium active:bg-amber-100 ${
                      esActivo(link.href)
                        ? "text-amber-900 bg-amber-50"
                        : "text-stone-700 hover:text-amber-900 hover:bg-amber-50"
                    }`}
                  >
                    {link.name}
                  </Link>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
    </header>
  );
};

export default Header;
