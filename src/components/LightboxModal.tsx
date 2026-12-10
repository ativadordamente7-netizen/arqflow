import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatDateBr } from '../lib/format';

export interface LightboxPhoto {
  id: string;
  imageUrl: string;
  caption: string;
  takenAt: string;
}

export function LightboxModal({
  photos,
  currentIndex,
  onClose,
  onNavigate,
}: {
  photos: LightboxPhoto[];
  currentIndex: number | null;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}) {
  const isOpen = currentIndex !== null && photos[currentIndex] !== undefined;
  const photo = currentIndex !== null ? photos[currentIndex] : undefined;

  useEffect(() => {
    if (!isOpen || currentIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && currentIndex > 0) onNavigate(currentIndex - 1);
      if (e.key === 'ArrowRight' && currentIndex < photos.length - 1) onNavigate(currentIndex + 1);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, currentIndex, photos.length, onClose, onNavigate]);

  if (!isOpen || !photo || currentIndex === null) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#171717]/95 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Visualização ampliada da fotografia"
    >
      <div className="flex items-center justify-between text-white/90">
        <div className="text-xs font-mono tabular-nums text-white/70">
          {currentIndex + 1} / {photos.length} · {formatDateBr(photo.takenAt)}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar visualização"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="relative flex-1 flex items-center justify-center my-4 min-h-0">
        {currentIndex > 0 && (
          <button
            type="button"
            onClick={() => onNavigate(currentIndex - 1)}
            aria-label="Foto anterior"
            className="absolute left-0 sm:left-2 z-10 min-h-[48px] min-w-[48px] flex items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/75 transition-colors"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        <img
          src={photo.imageUrl}
          alt={photo.caption || 'Fotografia do projeto'}
          referrerPolicy="no-referrer"
          className="max-h-full max-w-full object-contain rounded-lg select-none"
        />

        {currentIndex < photos.length - 1 && (
          <button
            type="button"
            onClick={() => onNavigate(currentIndex + 1)}
            aria-label="Próxima foto"
            className="absolute right-0 sm:right-2 z-10 min-h-[48px] min-w-[48px] flex items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/75 transition-colors"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      <div className="text-center max-w-2xl mx-auto">
        <p className="text-sm text-white/90 leading-relaxed">
          {photo.caption || 'Sem legenda registrada'}
        </p>
      </div>
    </div>
  );
}
