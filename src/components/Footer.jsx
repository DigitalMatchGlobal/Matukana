'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import React from 'react';
import { ArrowUp, Instagram, Facebook, Zap, Star, MessageCircle } from 'lucide-react'; 
import { Button } from '@/components/ui/button';

const Footer = () => {
  const router = useRouter();

  // ⚠️ REEMPLAZA ESTO CON EL LINK DE TU AMIGO
  // Si no tienes el link corto, busca el negocio en Google Maps, dale a "Compartir" y copia ese link.
  const GOOGLE_REVIEW_LINK = "https://g.page/r/Cd2im7cmXmSGEAE/review"; 

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAdminClick = (e) => {
    e.preventDefault();
    router.push('/admin');
  };

  const NavLink = ({ href, children }) => (
    <Link
        href={href}
        className="text-stone-300 hover:text-white text-sm text-left transition-colors group flex items-center gap-2"
    >
        <span className="w-0 group-hover:w-2 h-0.5 bg-amber-500 transition-all duration-300 rounded-full"></span>
        {children}
    </Link>
  );

  return (
    <footer className="bg-stone-900 text-white pt-16 pb-10 px-4 relative overflow-hidden">
      
      {/* Círculo decorativo gigante de fondo */}
      <div className="absolute -top-20 -right-20 w-96 h-96 bg-amber-900/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="container mx-auto max-w-6xl relative z-10">
        
        {/* --- NUEVA SECCIÓN MINIMALISTA DE RESEÑAS --- */}
        {/* Se integra visualmente usando tonos stone oscuros y bordes sutiles */}
        <div className="mb-16 bg-stone-800/30 backdrop-blur-sm border border-stone-800 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-6 group hover:border-stone-700 transition-colors duration-500">
          
          <div className="flex flex-col md:flex-row items-center text-center md:text-left gap-4">
             {/* Icono Google visualmente simplificado o Estrellas */}
             <div className="bg-stone-800 p-3 rounded-full shrink-0">
                <div className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} size={14} className="fill-amber-500 text-amber-500" />
                  ))}
                </div>
             </div>
             
             <div>
               <h4 className="font-serif font-bold text-lg text-stone-100">
                 ¿Disfrutaste la experiencia?
               </h4>
               <p className="text-stone-400 text-sm">
                 Tu opinión nos ayuda a seguir sembrando bienestar.
               </p>
             </div>
          </div>

          <a 
            href={GOOGLE_REVIEW_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 flex items-center gap-2 bg-stone-100 hover:bg-amber-500 text-stone-900 hover:text-white px-5 py-2.5 rounded-xl font-medium text-sm transition-all duration-300 shadow-lg hover:shadow-amber-900/20 transform hover:-translate-y-0.5"
          >
            <MessageCircle size={16} />
            <span>Dejar reseña en Google</span>
          </a>
        </div>
        {/* ------------------------------------------- */}

        <div className="grid md:grid-cols-4 gap-12 mb-16">
          
          {/* Columna Marca */}
          <div className="space-y-6 md:col-span-2">
            <div className="flex items-center gap-3">
              {/* LOGO REAL MATUKANA */}
              <div className="bg-stone-800 p-2 rounded-xl border border-stone-700/50 shadow-lg group hover:border-amber-500/30 transition-all duration-500">
                  <Image
                    src="https://xwotrjojocxpjwalanqh.supabase.co/storage/v1/object/public/media/matukana/matukanaicon.png"
                    alt="Logo Matukana"
                    width={40}
                    height={40}
                    className="w-10 h-10 object-contain group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500"
                  />
              </div>
              <span className="text-3xl font-serif font-bold tracking-wide text-stone-100">MATUKANA</span>
            </div>
            <p className="text-stone-400 text-sm leading-relaxed max-w-sm">
              Medicina natural, terapias y experiencias conscientes. Un puente entre la sabiduría de la tierra y tu bienestar en Salta, Argentina.
            </p>
            <div className="flex gap-4 pt-2">
                {/* Redes Sociales con efecto hover */}
                <a href="https://www.instagram.com/vive.matukana/" target="_blank" rel="noopener noreferrer" className="bg-stone-800 p-2 rounded-full hover:bg-amber-600 hover:text-white text-stone-400 transition-all duration-300 hover:scale-110"><Instagram size={20} /></a>
                <a href="#" className="bg-stone-800 p-2 rounded-full hover:bg-blue-600 hover:text-white text-stone-400 transition-all duration-300 hover:scale-110"><Facebook size={20} /></a>
            </div>
          </div>

          {/* Columna Navegación */}
          <div className="space-y-4">
            <span className="font-bold text-lg text-amber-500 block mb-4">Explorar</span>
            <nav className="flex flex-col gap-3">
              <NavLink href="/">Inicio</NavLink>
              <NavLink href="/#sobre-agustin">Sobre Agustín</NavLink>
              <NavLink href="/productos">Productos</NavLink>
              <NavLink href="/terapias">Terapias</NavLink>
              <NavLink href="/experiencias">Experiencias</NavLink>
            </nav>
          </div>

          {/* Columna Contacto */}
          <div className="space-y-4">
            <span className="font-bold text-lg text-amber-500 block mb-4">Contacto</span>
            <div className="space-y-3 text-sm text-stone-300">
              <p className="flex items-start gap-3">
                <span className="opacity-50">📍</span> Salta, Argentina
              </p>
              <p className="flex items-start gap-3">
                <span className="opacity-50">📱</span> +54 9 3874 83-3177
              </p>
              <p className="text-xs italic text-stone-500 mt-6 border-l-2 border-stone-700 pl-3">
                "Con amor desde el corazón de los valles"
              </p>
            </div>
          </div>
        </div>

        <nav aria-label="Legales" className="flex flex-wrap items-center gap-x-6 gap-y-3 pb-8 text-sm text-stone-400">
          <Link href="/terminos" className="hover:text-white">Términos y condiciones</Link>
          <Link href="/privacidad" className="hover:text-white">Privacidad</Link>
          <Link href="/arrepentimiento" className="rounded-full border border-stone-600 px-4 py-2 text-xs font-bold tracking-wider text-stone-200 hover:border-amber-500 hover:text-white">BOTÓN DE ARREPENTIMIENTO</Link>
        </nav>

        {/* Barra inferior */}
        <div className="border-t border-stone-800 pt-8 flex flex-col md:flex-row items-center justify-between gap-6">
          
          <div className="flex flex-col md:flex-row items-center gap-4 md:gap-8">
            <p className="text-stone-500 text-xs">
              © {new Date().getFullYear()} Matukana. Todos los derechos reservados.
            </p>
            
            {/* --- FIRMA DIGITAL MATCH GLOBAL --- */}
            <a 
              href="https://www.digitalmatchglobal.com/" 
              target="_blank" 
              rel="noopener noreferrer"
              className="group relative flex items-center gap-2 px-3 py-1.5 rounded-full bg-stone-950 border border-stone-800 hover:border-[#2563EB]/50 transition-all duration-500 overflow-hidden"
            >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#2563EB]/20 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000"></div>
                
                <span className="text-[10px] text-stone-500 uppercase tracking-wider font-medium group-hover:text-stone-400 transition-colors">Made by</span>
                
                <span className="text-xs font-bold bg-gradient-to-r from-[#2563EB] to-[#6D5DFE] bg-clip-text text-transparent transition-all duration-300 group-hover:brightness-125">
                    DigitalMatchGlobal
                </span>
                
                <Zap size={10} className="text-stone-600 group-hover:text-[#6D5DFE] group-hover:fill-[#6D5DFE] transition-all duration-300" />
            </a>
          </div>
          
          <div className="flex items-center gap-6">
              <button 
                onClick={handleAdminClick}
                className="text-stone-700 hover:text-stone-400 text-xs transition-colors uppercase tracking-wider font-bold"
              >
                Admin
              </button>
              
              <Button 
                onClick={scrollToTop}
                variant="outline"
                size="icon"
                className="rounded-full bg-stone-800 border-stone-700 text-stone-300 hover:bg-amber-600 hover:text-white hover:border-amber-600 transition-all shadow-lg hover:shadow-amber-900/20"
              >
                <ArrowUp size={18} />
              </Button>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;