import { useEffect, useState } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import { fetchPublicShareBundle } from '../lib/firestoreService';
import { formatDateBr } from '../lib/format';
import type { PublicShare, PublicSharePhoto, PublicShareUpdate } from '../types';
import { LightboxModal, type LightboxPhoto } from './LightboxModal';
import { StatusText } from './StatusText';

export function PublicShareView({
  shareToken,
  isArchitectPreview,
  onExitPreview,
}: {
  shareToken: string;
  isArchitectPreview?: boolean;
  onExitPreview?: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [share, setShare] = useState<PublicShare | null>(null);
  const [photos, setPhotos] = useState<PublicSharePhoto[]>([]);
  const [updates, setUpdates] = useState<PublicShareUpdate[]>([]);
  const [lightboxPhotos, setLightboxPhotos] = useState<LightboxPhoto[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPublicShareBundle(shareToken)
      .then((bundle) => {
        if (!active) return;
        if (!bundle) {
          setShare(null);
          setPhotos([]);
          setUpdates([]);
        } else {
          setShare(bundle.share);
          setPhotos(bundle.photos);
          setUpdates(bundle.updates);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [shareToken]);

  const leadPhoto = photos[0];

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#171717]">
      <header className="border-b border-[#E8E0D3] bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-base font-semibold tracking-tight text-[#171717] whitespace-nowrap">
              {share?.studioName || 'ARQFLOW'}
            </span>
            <span className="w-4 h-[1.5px] bg-[#B69A70] shrink-0" aria-hidden="true" />
          </div>

          {isArchitectPreview && onExitPreview ? (
            <button
              type="button"
              onClick={onExitPreview}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-[#171717] bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl hover:border-[#B69A70] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar ao painel</span>
            </button>
          ) : (
            <span className="text-xs text-[#77736D] whitespace-nowrap">
              Acompanhamento de Projeto
            </span>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-12">
        {loading ? (
          <div className="space-y-6">
            <div className="h-10 w-2/3 bg-[#E8E0D3]/60 rounded-xl animate-pulse" />
            <div className="h-24 w-full bg-[#E8E0D3]/60 rounded-2xl animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="aspect-4/3 bg-[#E8E0D3]/60 rounded-2xl animate-pulse" />
              ))}
            </div>
          </div>
        ) : !share ? (
          <div className="max-w-md mx-auto bg-white border border-[#E8E0D3] rounded-2xl p-8 text-center mt-8 shadow-[0_1px_3px_rgba(23,23,23,0.03)]">
            <div className="w-11 h-11 rounded-xl bg-[#F7F5F0] border border-[#E8E0D3] flex items-center justify-center mx-auto mb-4">
              <Lock className="w-5 h-5 text-[#77736D]" />
            </div>
            <h1 className="text-lg font-semibold text-[#171717] mb-2">
              Link indisponível ou desativado
            </h1>
            <p className="text-sm text-[#77736D] leading-relaxed">
              Este endereço de acompanhamento foi desativado pelo arquiteto responsável ou não é mais válido.
            </p>
          </div>
        ) : (
          <div className="space-y-10">
            {/* Project Hero Summary */}
            <section className="bg-white border border-[#E8E0D3] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(23,23,23,0.03)]">
              {leadPhoto && (
                <button
                  type="button"
                  onClick={() => {
                    setLightboxPhotos(photos);
                    setLightboxIndex(0);
                  }}
                  className="w-full h-56 sm:h-80 bg-[#F7F5F0] border-b border-[#E8E0D3] overflow-hidden block group"
                  aria-label="Ampliar fotografia em destaque"
                >
                  <img
                    src={leadPhoto.imageUrl}
                    alt={leadPhoto.caption || share.projectName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.01] transition-transform duration-300"
                  />
                </button>
              )}

              <div className="p-6 sm:p-8 space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <StatusText status={share.status} />
                  <span aria-hidden="true" className="text-[#E8E0D3]">·</span>
                  <span className="text-xs font-medium text-[#8F7349]">{share.projectType}</span>
                  {share.expectedEndDate && (
                    <>
                      <span aria-hidden="true" className="text-[#E8E0D3]">·</span>
                      <span className="text-xs font-mono tabular-nums text-[#77736D]">
                        Previsão {formatDateBr(share.expectedEndDate)}
                      </span>
                    </>
                  )}
                </div>

                <h1 className="text-3xl sm:text-4xl font-semibold text-[#171717] tracking-[-0.02em]">
                  {share.projectName}
                </h1>

                {share.description && (
                  <p className="text-base text-[#171717]/85 leading-relaxed max-w-3xl whitespace-pre-line">
                    {share.description}
                  </p>
                )}
              </div>
            </section>

            {/* Updates Timeline */}
            <section className="space-y-4">
              <h2 className="text-xl font-semibold text-[#171717] tracking-tight">Atualizações</h2>
              {updates.length === 0 ? (
                <div className="bg-white border border-[#E8E0D3] rounded-2xl p-8 text-sm text-[#77736D]">
                  Nenhuma atualização publicada ainda.
                </div>
              ) : (
                <div className="bg-white border border-[#E8E0D3] rounded-2xl divide-y divide-[#F7F5F0] shadow-[0_1px_3px_rgba(23,23,23,0.03)]">
                  {updates.map((item) => (
                    <article key={item.id} className="p-6 space-y-3">
                      <p className="text-xs font-mono tabular-nums text-[#77736D]">
                        {formatDateBr(item.date)}
                      </p>
                      <p className="text-sm sm:text-base text-[#171717] leading-relaxed whitespace-pre-line">
                        {item.text}
                      </p>
                      {item.photoUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setLightboxPhotos([
                              {
                                id: item.id,
                                imageUrl: item.photoUrl,
                                caption: item.text,
                                takenAt: item.date,
                              },
                            ]);
                            setLightboxIndex(0);
                          }}
                          className="block w-full sm:max-w-sm aspect-16/10 rounded-xl overflow-hidden border border-[#E8E0D3] bg-[#F7F5F0]"
                        >
                          <img
                            src={item.photoUrl}
                            alt={item.photoCaption || 'Fotografia da atualização'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* Photo Gallery */}
            <section className="space-y-4">
              <h2 className="text-xl font-semibold text-[#171717] tracking-tight">
                Galeria de fotografias ({photos.length})
              </h2>
              {photos.length === 0 ? (
                <div className="bg-white border border-[#E8E0D3] rounded-2xl p-8 text-sm text-[#77736D]">
                  Ainda não há fotografias publicadas neste projeto.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {photos.map((photo, index) => (
                    <div
                      key={photo.id}
                      className="bg-white border border-[#E8E0D3] rounded-2xl overflow-hidden flex flex-col shadow-[0_1px_3px_rgba(23,23,23,0.03)]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setLightboxPhotos(photos);
                          setLightboxIndex(index);
                        }}
                        className="aspect-4/3 w-full bg-[#F7F5F0] overflow-hidden group"
                      >
                        <img
                          src={photo.imageUrl}
                          alt={photo.caption || `Fotografia de ${share.projectName}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                        />
                      </button>
                      <div className="p-4">
                        <p className="text-xs font-mono tabular-nums text-[#77736D] mb-1">
                          {formatDateBr(photo.takenAt)}
                        </p>
                        <p className="text-sm text-[#171717] leading-snug">
                          {photo.caption || 'Registro fotográfico'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <footer className="max-w-5xl mx-auto px-4 sm:px-8 py-8 border-t border-[#E8E0D3] text-xs text-[#77736D] flex items-center justify-between">
        <span>{share?.studioName || 'ARQFLOW'}</span>
        <span>Acompanhamento exclusivo do cliente</span>
      </footer>

      <LightboxModal
        photos={lightboxPhotos}
        currentIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onNavigate={setLightboxIndex}
      />
    </div>
  );
}
