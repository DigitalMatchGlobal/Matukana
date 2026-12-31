'use client';

import React, { useState } from 'react';
import { X, ArrowLeft, ArrowRight, Upload, Loader2, Crop } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/customSupabaseClient';
import EncuadreImagen from './EncuadreImagen';

// Regla de la casa (AGENTS.md, "Imágenes, tráfico y caché"): nunca se guarda el
// original que sube el usuario. Una foto de celular pesa 3-6 MB y la bajaría cada
// visita. Se achica en el navegador antes de subirla: lado mayor 1600 px, sin
// recortar, JPEG calidad 82 (~150 KB).
//
// Es del lado del cliente porque este panel sube directo a Storage, no hay
// servidor en el medio.
const LADO_MAX = 1600;
const CALIDAD = 0.82;

async function optimizarImagen(file) {
  // El GIF se deja tal cual: pasarlo por un canvas le quita la animación.
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;

  try {
    // 'from-image' respeta la rotación EXIF: una foto vertical de celular no
    // termina acostada.
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const escala = Math.min(1, LADO_MAX / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * escala);
    const h = Math.round(bitmap.height * escala);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    // JPEG no tiene transparencia: sin fondo, un PNG con alfa saldría con negro.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', CALIDAD));
    // Si ya era chica y liviana, el original gana.
    if (!blob || (escala === 1 && blob.size >= file.size)) return file;
    return blob;
  } catch {
    // Si el navegador no puede procesarla, se sube como vino: mejor eso que
    // bloquearle la carga a Agus.
    return file;
  }
}

const controlFoto = 'h-8 w-8 rounded flex items-center justify-center text-stone-600 hover:bg-stone-200 disabled:opacity-30 disabled:hover:bg-transparent';

const ImageUploader = ({ images = [], onChange, maxImages = 2, bucketName = 'media', folderPath = 'productos', encuadre = false }) => {
  const [uploading, setUploading] = useState(false);
  const [encuadrando, setEncuadrando] = useState(null); // índice de la foto

  // Nombre único (uuid) y sin pisar nunca: la URL no cambia de contenido, por eso puede
  // cachearse un año. Cambiar o reencuadrar una foto = subir otra.
  const subir = async (archivo, ext) => {
    const filePath = `${folderPath}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage
      .from(bucketName)
      .upload(filePath, archivo, { cacheControl: '31536000', upsert: false, contentType: archivo.type });
    if (error) throw error;
    return supabase.storage.from(bucketName).getPublicUrl(filePath).data.publicUrl;
  };

  const guardarEncuadre = async (blob) => {
    const nueva = await subir(blob, 'jpg');
    onChange(images.map((u, n) => (n === encuadrando ? nueva : u)));
  };

  const handleFileUpload = async (event) => {
    try {
      const file = event.target.files[0];
      if (!file) return;

      if (images.length >= maxImages) {
        alert(`Solo puedes subir un máximo de ${maxImages} imágenes.`);
        return;
      }

      setUploading(true);

      // 1. Optimizar ANTES de subir (nunca se guarda el original)
      const archivo = await optimizarImagen(file);
      const ext = archivo.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop() || 'bin').toLowerCase();

      const publicUrl = await subir(archivo, ext);

      // 4. Actualizar el estado con la nueva URL
      onChange([...images, publicUrl]);

    } catch (error) {
      console.error('Error subiendo imagen:', error);
      alert('Hubo un error al subir la imagen. Revisa la consola o las políticas de tu bucket.');
    } finally {
      setUploading(false);
      // Limpiar el input para permitir subir el mismo archivo si se borró y se quiere subir de nuevo
      event.target.value = ''; 
    }
  };

  const handleRemove = (index) => {
    const newImages = [...images];
    newImages.splice(index, 1);
    onChange(newImages);
    // Nota: Opcionalmente aquí podrías agregar lógica para borrar el archivo del bucket también,
    // pero usualmente se dejan por seguridad o historial.
  };

  const handleMove = (index, direction) => {
    const newImages = [...images];
    if (direction === 'left' && index > 0) {
      [newImages[index - 1], newImages[index]] = [newImages[index], newImages[index - 1]];
    } else if (direction === 'right' && index < newImages.length - 1) {
      [newImages[index + 1], newImages[index]] = [newImages[index], newImages[index + 1]];
    }
    onChange(newImages);
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        <label className="text-sm font-medium text-stone-700">
            Imágenes ({images.length}/{maxImages})
        </label>
        {uploading && <span className="text-xs text-amber-600 flex items-center gap-1"><Loader2 className="animate-spin h-3 w-3"/> Subiendo...</span>}
      </div>
      
      {/* Botón de carga */}
      {images.length < maxImages && (
        <div className="flex gap-2">
           <input
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            disabled={uploading}
            className="hidden"
            id="file-upload"
          />
          <label htmlFor="file-upload" className="w-full">
            <div className={`
                flex items-center justify-center gap-2 w-full h-10 border-2 border-dashed rounded-md cursor-pointer transition-colors
                ${uploading ? 'bg-stone-100 border-stone-300' : 'border-stone-300 hover:border-amber-500 hover:bg-amber-50'}
            `}>
                {uploading ? (
                    <Loader2 size={16} className="animate-spin text-stone-500" />
                ) : (
                    <Upload size={16} className="text-stone-500" />
                )}
                <span className="text-sm text-stone-600 font-medium">
                    {uploading ? 'Procesando...' : 'Cargar imagen'}
                </span>
            </div>
          </label>
        </div>
      )}

      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-3 mt-2">
          {images.map((url, idx) => (
            <div key={url} className="rounded-md overflow-hidden border border-stone-200 bg-white shadow-sm">
              <div className={`relative ${encuadre ? 'aspect-square bg-white' : 'aspect-video bg-stone-100'}`}>
                <img src={url} alt={`Foto ${idx + 1}`} className={`w-full h-full ${encuadre ? 'object-contain' : 'object-cover'}`} />
                <div className="absolute top-1 left-1 bg-black/50 text-white text-[10px] px-1.5 py-0.5 rounded-full">
                  #{idx + 1}
                </div>
              </div>

              {/* Controles siempre a la vista: en el celular no hay "pasar el mouse". */}
              <div className="flex items-center justify-between gap-1 border-t border-stone-200 bg-stone-50 p-1">
                <div className="flex">
                  <button type="button" onClick={() => handleMove(idx, 'left')} disabled={idx === 0} className={controlFoto} aria-label={`Mover la foto ${idx + 1} antes`} title="Mover antes">
                    <ArrowLeft size={15} />
                  </button>
                  <button type="button" onClick={() => handleMove(idx, 'right')} disabled={idx === images.length - 1} className={controlFoto} aria-label={`Mover la foto ${idx + 1} después`} title="Mover después">
                    <ArrowRight size={15} />
                  </button>
                </div>
                <button type="button" onClick={() => handleRemove(idx)} className={`${controlFoto} !text-red-600 hover:!bg-red-50`} aria-label={`Eliminar la foto ${idx + 1}`} title="Eliminar">
                  <X size={15} />
                </button>
              </div>
              {encuadre && (
                <button type="button" onClick={() => setEncuadrando(idx)} className="w-full h-9 flex items-center justify-center gap-1.5 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200">
                  <Crop size={13} /> Encuadrar
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {encuadrando !== null && images[encuadrando] && (
        <EncuadreImagen url={images[encuadrando]} onCerrar={() => setEncuadrando(null)} onGuardar={guardarEncuadre} />
      )}
      
      {images.length === 0 && (
          <div className="text-center py-4 bg-stone-50 border border-dashed border-stone-200 rounded-md">
             <p className="text-xs text-stone-400 italic">No hay imágenes seleccionadas</p>
          </div>
      )}

      <p className="text-[11px] text-stone-500 bg-amber-50/50 p-2 rounded border border-amber-100/50">
        {encuadre
          ? 'Sirve cualquier foto del celular: se achica sola al subirla. Con “Encuadrar” la acomodás en el cuadrado.'
          : 'Conviene una foto horizontal. Se achica sola al subirla.'}
      </p>
      
    </div>
  );
};

export default ImageUploader;