import { useState } from 'react';
import { X } from 'lucide-react';
import {
  FIELD_LIMITS,
  PROJECT_STATUSES,
  PROJECT_TYPES,
  type Project,
  type ProjectInput,
  type ProjectStatus,
  type ProjectType,
} from '../types';
import { todayIsoDate } from '../lib/format';

export function ProjectFormModal({
  initialProject,
  onClose,
  onSubmit,
}: {
  initialProject?: Project | null;
  onClose: () => void;
  onSubmit: (data: ProjectInput) => Promise<void>;
}) {
  const isEditing = Boolean(initialProject);
  const [name, setName] = useState(initialProject?.name ?? '');
  const [clientName, setClientName] = useState(initialProject?.clientName ?? '');
  const [clientContact, setClientContact] = useState(initialProject?.clientContact ?? '');
  const [projectType, setProjectType] = useState<ProjectType>(
    initialProject?.projectType ?? 'Residencial',
  );
  const [address, setAddress] = useState(initialProject?.address ?? '');
  const [description, setDescription] = useState(initialProject?.description ?? '');
  const [startDate, setStartDate] = useState(initialProject?.startDate ?? todayIsoDate());
  const [expectedEndDate, setExpectedEndDate] = useState(initialProject?.expectedEndDate ?? '');
  const [status, setStatus] = useState<ProjectStatus>(initialProject?.status ?? 'Planejamento');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Informe o nome do projeto.');
      return;
    }
    if (!clientName.trim()) {
      setError('Informe o nome do cliente.');
      return;
    }
    if (startDate && expectedEndDate && expectedEndDate < startDate) {
      setError('O prazo previsto não pode ser anterior à data de início.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSubmit({
        name: name.trim(),
        clientName: clientName.trim(),
        clientContact: clientContact.trim(),
        projectType,
        address: address.trim(),
        description: description.trim(),
        startDate,
        expectedEndDate,
        status,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar o projeto.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col bg-white rounded-t-3xl sm:rounded-2xl border border-[#E8E0D3] shadow-lg">
        <div className="px-6 pt-4 pb-4 border-b border-[#E8E0D3] shrink-0">
          <div className="w-10 h-1 bg-[#E8E0D3] rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[#171717]">
                {isEditing ? 'Editar Projeto' : 'Novo Projeto'}
              </h2>
              <p className="text-xs text-[#77736D] mt-0.5">
                Preencha as informações principais para organizar obra, fotos e prazos.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#77736D] hover:bg-[#F7F5F0] hover:text-[#171717] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#77736D] mb-1.5">
                Nome do projeto *
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.projectNameMax}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Residência Vila Nova"
                className="w-full h-11 px-3.5 text-sm bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#77736D] mb-1.5">
                Nome do cliente *
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.clientNameMax}
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Ex.: Camila e André Souza"
                className="w-full h-11 px-3.5 text-sm bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#77736D] mb-1.5">
                Telefone ou contato
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.clientContactMax}
                value={clientContact}
                onChange={(e) => setClientContact(e.target.value)}
                placeholder="Ex.: (11) 99999-0000"
                className="w-full h-11 px-3.5 text-sm bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#77736D] mb-1.5">
                Categoria arquitetônica
              </label>
              <select
                value={projectType}
                onChange={(e) => setProjectType(e.target.value as ProjectType)}
                className="w-full h-11 px-3.5 text-sm bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
              >
                {PROJECT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#77736D] mb-1.5">
                Status atual
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full h-11 px-3.5 text-sm bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
              >
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#77736D] mb-1.5">
                Localização / endereço da obra
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.addressMax}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Ex.: Rua das Acácias, 240 — Jardins, São Paulo"
                className="w-full h-11 px-3.5 text-sm bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#77736D] mb-1.5">
                Data de início
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-11 px-3.5 text-sm font-mono tabular-nums bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#77736D] mb-1.5">
                Prazo previsto
              </label>
              <input
                type="date"
                value={expectedEndDate}
                onChange={(e) => setExpectedEndDate(e.target.value)}
                className="w-full h-11 px-3.5 text-sm font-mono tabular-nums bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#77736D] mb-1.5">
                Descrição e escopo
              </label>
              <textarea
                rows={4}
                maxLength={FIELD_LIMITS.descriptionMax}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descreva o programa de necessidades, área aproximada e diretrizes do projeto..."
                className="w-full p-3.5 text-sm bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717] resize-y"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E8E0D3]">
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
              {saving ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Criar projeto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
