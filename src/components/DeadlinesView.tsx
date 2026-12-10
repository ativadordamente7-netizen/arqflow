import { useState } from 'react';
import { CalendarClock, CheckSquare, Plus, Square, Trash2 } from 'lucide-react';
import { formatDateBr, getDeadlineState, todayIsoDate } from '../lib/format';
import { FIELD_LIMITS, type Deadline, type Project } from '../types';

export function DeadlinesView({
  projects,
  deadlines,
  loading,
  onCreateDeadline,
  onToggleDeadline,
  onDeleteDeadline,
  onOpenProject,
}: {
  projects: Project[];
  deadlines: Deadline[];
  loading: boolean;
  onCreateDeadline: (data: {
    projectId: string;
    projectName: string;
    title: string;
    dueDate: string;
  }) => Promise<void>;
  onToggleDeadline: (deadline: Deadline) => Promise<void>;
  onDeleteDeadline: (deadlineId: string) => Promise<void>;
  onOpenProject: (projectId: string) => void;
}) {
  const activeProjects = projects.filter((p) => !p.archived);
  const [filter, setFilter] = useState<'pending' | 'completed' | 'all'>('pending');
  const [projectId, setProjectId] = useState(activeProjects[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(todayIsoDate());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const selectedProjectId =
    activeProjects.some((p) => p.id === projectId) ? projectId : activeProjects[0]?.id ?? '';

  const filteredDeadlines = deadlines.filter((d) => {
    if (filter === 'pending') return !d.completed;
    if (filter === 'completed') return d.completed;
    return true;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProject = activeProjects.find((p) => p.id === selectedProjectId);
    if (!targetProject) {
      setError('Cadastre um projeto ativo antes de adicionar um prazo.');
      return;
    }
    if (!title.trim()) {
      setError('Descreva o compromisso ou entrega.');
      return;
    }
    if (!dueDate) {
      setError('Selecione a data do prazo.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onCreateDeadline({
        projectId: targetProject.id,
        projectName: targetProject.name,
        title: title.trim(),
        dueDate,
      });
      setTitle('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao cadastrar prazo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-7">
      <div className="pb-6 border-b border-[#E8E0D3]">
        <div className="flex items-center gap-2 text-xs font-medium text-[#77736D] mb-1">
          <span className="w-5 h-[1.5px] bg-[#B69A70]" aria-hidden="true" />
          <span>Cronograma do Escritório</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#171717] tracking-[-0.02em]">
          Prazos e Entregas
        </h1>
        <p className="text-sm text-[#77736D] mt-1">
          Acompanhe aprovações, entregas técnicas e marcos de obra associados aos seus projetos.
        </p>
      </div>

      {/* Add Deadline Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E8E0D3] rounded-2xl p-6 space-y-4 shadow-[0_1px_3px_rgba(23,23,23,0.03)]"
      >
        <h2 className="text-sm font-semibold text-[#171717]">Novo prazo</h2>
        {error && (
          <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-[#77736D] mb-1">
              Descrição do prazo *
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.deadlineTitleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Entrega do projeto executivo de marcenaria"
              className="w-full h-11 px-3.5 text-sm bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-[#77736D] mb-1">
              Projeto associado *
            </label>
            <select
              value={selectedProjectId}
              onChange={(e) => setProjectId(e.target.value)}
              disabled={activeProjects.length === 0}
              className="w-full h-11 px-3.5 text-sm bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717] disabled:opacity-50"
            >
              {activeProjects.length === 0 ? (
                <option value="">Nenhum projeto ativo</option>
              ) : (
                activeProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="md:col-span-3 flex flex-col justify-end">
            <label className="block text-xs font-medium text-[#77736D] mb-1">Data *</label>
            <div className="flex items-center gap-2">
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="flex-1 h-11 px-3 text-sm font-mono tabular-nums bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
              />
              <button
                type="submit"
                disabled={submitting || activeProjects.length === 0}
                aria-label="Adicionar prazo"
                className="h-11 px-4 inline-flex items-center justify-center gap-1.5 bg-[#171717] text-white text-sm font-medium rounded-xl hover:bg-[#292929] disabled:opacity-50 transition-colors shrink-0"
              >
                <Plus className="w-4 h-4 text-[#B69A70]" />
                <span className="hidden sm:inline">Adicionar</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Filter Segmented Control */}
      <div className="inline-flex items-center gap-1 p-1 bg-[#E8E0D3]/60 rounded-xl">
        {[
          { key: 'pending', label: 'Pendentes' },
          { key: 'completed', label: 'Concluídos' },
          { key: 'all', label: 'Todos' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key as 'pending' | 'completed' | 'all')}
            className={`px-3.5 py-2 min-h-[38px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              filter === tab.key
                ? 'bg-white text-[#171717] shadow-xs'
                : 'text-[#77736D] hover:text-[#171717]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Deadlines Table/List */}
      <div className="bg-white border border-[#E8E0D3] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(23,23,23,0.03)]">
        {loading ? (
          <div className="divide-y divide-[#F7F5F0]">
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-5 flex items-center gap-4">
                <div className="w-6 h-6 bg-[#F7F5F0] rounded animate-pulse" />
                <div className="flex-1 h-4 bg-[#F7F5F0] rounded animate-pulse" />
              </div>
            ))}
          </div>
        ) : filteredDeadlines.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-10 h-10 rounded-xl bg-[#F7F5F0] border border-[#E8E0D3] flex items-center justify-center mx-auto mb-3">
              <CalendarClock className="w-5 h-5 text-[#B69A70]" />
            </div>
            <p className="text-sm font-medium text-[#171717] mb-1">
              Nenhum prazo nesta visualização
            </p>
            <p className="text-xs text-[#77736D]">
              Adicione um novo prazo acima para organizar suas entregas.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#F7F5F0]">
            {filteredDeadlines.map((deadline) => {
              const state = getDeadlineState(deadline.dueDate, deadline.completed);
              return (
                <div
                  key={deadline.id}
                  className="px-4 sm:px-6 py-3.5 flex items-center gap-3 hover:bg-[#F7F5F0]/60 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onToggleDeadline(deadline)}
                    aria-label={
                      deadline.completed
                        ? `Reabrir "${deadline.title}"`
                        : `Concluir "${deadline.title}"`
                    }
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#77736D] hover:text-[#171717] hover:bg-[#E8E0D3]/40 transition-colors shrink-0"
                  >
                    {deadline.completed ? (
                      <CheckSquare className="w-5 h-5 text-[#16A34A]" />
                    ) : (
                      <Square className="w-5 h-5" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        deadline.completed ? 'line-through text-[#77736D]' : 'text-[#171717]'
                      }`}
                    >
                      {deadline.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#77736D] mt-0.5">
                      <button
                        type="button"
                        onClick={() => onOpenProject(deadline.projectId)}
                        className="hover:text-[#171717] underline underline-offset-2 truncate"
                      >
                        {deadline.projectName}
                      </button>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDateBr(deadline.dueDate)}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`text-xs font-medium whitespace-nowrap shrink-0 hidden sm:inline ${
                      state.tone === 'completed'
                        ? 'text-[#16A34A]'
                        : state.tone === 'overdue'
                          ? 'text-[#DC2626]'
                          : state.tone === 'soon'
                            ? 'text-[#8F7349]'
                            : 'text-[#77736D]'
                    }`}
                  >
                    {state.label}
                  </span>

                  <button
                    type="button"
                    onClick={() => onDeleteDeadline(deadline.id)}
                    aria-label={`Excluir prazo "${deadline.title}"`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#77736D] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
