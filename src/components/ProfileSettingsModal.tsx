import { useState } from 'react';
import { X } from 'lucide-react';
import { FIELD_LIMITS, type UserProfile } from '../types';

export function ProfileSettingsModal({
  profile,
  onClose,
  onSave,
}: {
  profile: UserProfile;
  onClose: () => void;
  onSave: (displayName: string, studioName: string) => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [studioName, setStudioName] = useState(profile.studioName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setError('Informe seu nome profissional.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(displayName.trim(), studioName.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar o perfil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E8E0D3] p-6 shadow-lg">
        <div className="w-10 h-1 bg-[#E8E0D3] rounded-full mx-auto mb-4 sm:hidden" />
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-[#171717]">Perfil do Escritório</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#77736D] hover:bg-[#F7F5F0] hover:text-[#171717] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#77736D] mb-1.5">
              Nome do arquiteto ou responsável *
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.displayNameMax}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-11 px-3.5 text-sm bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
              placeholder="Ex.: Mariana Albuquerque"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#77736D] mb-1.5">
              Nome do escritório (exibido nos links de clientes)
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.studioNameMax}
              value={studioName}
              onChange={(e) => setStudioName(e.target.value)}
              className="w-full h-11 px-3.5 text-sm bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
              placeholder="Ex.: Estúdio Traço Arquitetura"
            />
          </div>

          <div className="text-xs text-[#77736D]">
            E-mail conectado: <span className="text-[#171717] font-medium">{profile.email}</span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#77736D] hover:text-[#171717] rounded-xl hover:bg-[#F7F5F0] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-[#171717] rounded-xl hover:bg-[#292929] disabled:opacity-50 transition-colors"
            >
              {saving ? 'Salvando...' : 'Salvar alterações'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
