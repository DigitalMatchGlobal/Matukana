'use client';

import { useRouter } from 'next/navigation';
import React, { useState, useEffect } from 'react';
import { ShoppingBag, LogOut, Package, Heart, Sparkles, Image as ImageIcon, ExternalLink, LayoutDashboard, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ConsultasManager from '@/components/admin/ConsultasManager';
import ProductManager from '@/components/admin/ProductManager';
import TherapyManager from '@/components/admin/TherapyManager';
import ExperienceManager from '@/components/admin/ExperienceManager';
import GalleryManager from '@/components/admin/GalleryManager';
import OrderManager from '@/components/admin/OrderManager';
import Ajustes from '@/components/admin/Ajustes';
import CambiarPassword from '@/components/admin/CambiarPassword';
import { supabase } from '@/lib/customSupabaseClient';
import { useToast } from '@/components/ui/use-toast';

const AdminDashboard = ({ onLogout }) => {
  const router = useRouter();

  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("orders");
  const [aPreparar, setAPreparar] = useState(0);
  const { toast } = useToast();

  // Cuántos pedidos pagados esperan que los prepare: es el número que aparece en la pestaña.
  const contarAPreparar = async () => {
    const { count } = await supabase.from('orders').select('id', { count: 'exact', head: true })
      .eq('payment_status', 'completed').eq('order_status', 'processing');
    setAPreparar(count || 0);
  };

  useEffect(() => {
    contarAPreparar();
    const t = setInterval(contarAPreparar, 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    loadInquiries();

    // Set up realtime subscription
    const subscription = supabase
      .channel('inquiries_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inquiries' }, payload => {
        loadInquiries();
      })
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const loadInquiries = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('inquiries')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      toast({
        variant: "destructive",
        title: "Error al cargar",
        description: error.message
      });
    } else {
      setInquiries(data || []);
    }
    setLoading(false);
  };

  const updateInquiryStatus = async (id, newStatus) => {
    // Optimistic update
    setInquiries(prev => prev.map(inq => 
      inq.id === id ? { ...inq, status: newStatus } : inq
    ));

    const { error } = await supabase
      .from('inquiries')
      .update({ status: newStatus })
      .eq('id', id);

    if (error) {
      toast({
        variant: "destructive",
        title: "Error al actualizar",
        description: "No se pudo cambiar el estado."
      });
      loadInquiries();
    }
  };

  // En tandas: la lista de ids viaja en la URL y con cientos no entraría.
  const cerrarConsultas = async (ids) => {
    for (let i = 0; i < ids.length; i += 100) {
      const { error } = await supabase.from('inquiries').update({ status: 'completed' }).in('id', ids.slice(i, i + 100));
      if (error) { toast({ variant: "destructive", title: "Error al cerrar", description: error.message }); break; }
    }
    loadInquiries();
  };

  const handleBackToSite = () => {
    router.push('/');
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Buenos días";
    if (hour < 18) return "Buenas tardes";
    return "Buenas noches";
  };

  return (
    <div className="min-h-screen bg-stone-50/50">
      
      {/* --- HEADER --- */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-50 shadow-sm">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
             {/* Logo pequeño */}
             <div className="bg-amber-100/50 p-1.5 rounded-lg">
                <img 
                    src="https://xwotrjojocxpjwalanqh.supabase.co/storage/v1/object/public/media/matukana/matukanaicon.png" 
                    alt="Logo" 
                    className="w-6 h-6 object-contain"
                />
             </div>
             <div>
                <h1 className="text-lg font-bold text-stone-900 leading-tight">Matukana Admin</h1>
                <p className="text-[10px] text-stone-500 font-medium uppercase tracking-wider">Panel de Control</p>
             </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              onClick={handleBackToSite}
              variant="ghost"
              size="sm"
              className="text-stone-600 hover:text-amber-700 hidden md:flex"
            >
              <ExternalLink size={16} className="mr-2" />
              Ver Sitio
            </Button>
            <CambiarPassword />
            <div className="h-6 w-px bg-stone-200 hidden md:block mx-1"></div>
            <Button
              onClick={onLogout}
              variant="ghost"
              size="sm"
              className="text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              <LogOut size={16} className="mr-2" />
              Salir
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        
        <h2 className="text-xl font-serif font-bold text-stone-800 mb-5">{getGreeting()}, Agustín.</h2>

        {/* --- CONTENIDO PRINCIPAL --- */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          
          {/* Navegación de Pestañas (Scrollable en móvil) */}
          <div className="w-full overflow-x-auto pb-2 no-scrollbar">
            <TabsList className="bg-white border border-stone-200 p-1.5 h-auto inline-flex min-w-max rounded-xl shadow-sm">
                <TabItem value="orders" icon={<ShoppingBag size={16} />} label="Pedidos" badge={aPreparar} />
                <TabItem value="inquiries" icon={<LayoutDashboard size={16} />} label="Consultas" />
                <TabItem value="products" icon={<Package size={16} />} label="Productos" />
                <TabItem value="therapies" icon={<Heart size={16} />} label="Terapias" />
                <TabItem value="experiences" icon={<Sparkles size={16} />} label="Experiencias" />
                <TabItem value="gallery" icon={<ImageIcon size={16} />} label="Galería" />
                <TabItem value="settings" icon={<Settings size={16} />} label="Ajustes" />
            </TabsList>
          </div>

          {/* --- OTROS PANELES --- */}
          <div className="bg-white rounded-xl shadow-sm border border-stone-200 p-6 min-h-[400px]">
            <TabsContent value="orders" className="mt-0 focus-visible:ring-0">
                <OrderManager onCambio={contarAPreparar} />
            </TabsContent>

            <TabsContent value="inquiries" className="mt-0 focus-visible:ring-0">
                <ConsultasManager consultas={inquiries} cargando={loading} onCambiarEstado={updateInquiryStatus}
                  onCerrarVarias={cerrarConsultas} onActualizar={loadInquiries} />
            </TabsContent>

            <TabsContent value="products" className="mt-0 focus-visible:ring-0">
                <ProductManager />
            </TabsContent>

            <TabsContent value="therapies" className="mt-0 focus-visible:ring-0">
                <TherapyManager />
            </TabsContent>

            <TabsContent value="experiences" className="mt-0 focus-visible:ring-0">
                <ExperienceManager />
            </TabsContent>

            <TabsContent value="gallery" className="mt-0 focus-visible:ring-0">
                <GalleryManager />
            </TabsContent>

            <TabsContent value="settings" className="mt-0 focus-visible:ring-0">
                <Ajustes />
            </TabsContent>
          </div>

        </Tabs>
      </main>
    </div>
  );
};

// --- COMPONENTES AUXILIARES PARA LIMPIEZA ---

const TabItem = ({ value, icon, label, badge }) => (
    <TabsTrigger 
        value={value} 
        className="flex items-center gap-2 px-5 py-2.5 rounded-lg data-[state=active]:bg-stone-900 data-[state=active]:text-white data-[state=active]:shadow-md transition-all duration-200 text-stone-600 font-medium"
    >
        {icon}
        <span>{label}</span>
        {badge > 0 && (
          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-amber-500 text-stone-900 text-[11px] font-bold flex items-center justify-center" aria-label={`${badge} para preparar`}>{badge}</span>
        )}
    </TabsTrigger>
);

export default AdminDashboard;