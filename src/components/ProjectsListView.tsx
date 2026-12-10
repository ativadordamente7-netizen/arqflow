import { useState } from 'react';
import { Archive, ArchiveRestore, Edit3, Image as ImageIcon, Plus, Search } from 'lucide-react';
import { formatDateBr } from '../lib/format';
import { PROJECT_STATUSES, type Project, type ProjectStatus } from '../types';
import { StatusText } from './StatusText';

export function ProjectsListView({
  projects,
  loading,
  onNewProject,
  onOpenProject,
  onEditProject,
  onToggleArchive,
}: {
  projects: Project[];
  loading: boolean;
  onNewProject: () => void;
  onOpenProject: (projectId: string) => void;
  onEditProject: (project: Project) => void;
  onToggleArchive: (project: Project) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todos' | ProjectStatus>('Todos');
  const [showArchived, setShowArchived] = useState(false);

  const filtered = projects.filter((project) => {
    if (project.archived !== showArchived) return false;
    if (statusFilter !== 'Todos' && project.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        project.name.toLowerCase().includes(q) ||
        project.clientName.toLowerCase().includes(q) ||
        project.address.toLowerCase().includes(q) ||
        project.projectType.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E8E0D3]">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#77736D] mb-1">
            <span className="w-5 h-[1.5px] bg-[#B69A70]" aria-hidden="true" />
            <span>Portfólio do Escritório</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#171717] tracking-[-0.02em]">
            Projetos
          </h1>
          <p className="text-sm text-[#77736D] mt-1">
            Organize fichas técnicas, galerias fotográficas e links de acompanhamento.
          </p>
        </div>

        <button
          type="button"
          onClick={onNewProject}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[46px] bg-[#171717] text-white text-sm font-medium rounded-xl hover:bg-[#292929] shadow-[0_1px_3px_rgba(23,23,23,0.08)] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 text-[#B69A70]" />
          <span>Novo Projeto</span>
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#77736D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por projeto, cliente ou localização..."
            className="w-full h-11 pl-10 pr-4 text-sm bg-white border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717] transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
          <div className="inline-flex items-center gap-1 p-1 bg-[#E8E0D3]/60 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => setShowArchived(false)}
              className={`px-3.5 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                !showArchived
                  ? 'bg-white text-[#171717] shadow-xs'
                  : 'text-[#77736D] hover:text-[#171717]'
              }`}
            >
              Ativos
            </button>
            <button
              type="button"
              onClick={() => setShowArchived(true)}
              className={`px-3.5 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                showArchived
                  ? 'bg-white text-[#171717] shadow-xs'
                  : 'text-[#77736D] hover:text-[#171717]'
              }`}
            >
              Arquivados
            </button>
          </div>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['Todos', ...PROJECT_STATUSES] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
              statusFilter === status
                ? 'bg-[#171717] text-white border-[#171717]'
                : 'bg-white text-[#77736D] border-[#E8E0D3] hover:text-[#171717] hover:border-[#B69A70]'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* Large-Image Portfolio Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-[#E8E0D3] rounded-2xl p-5 space-y-4">
              <div className="aspect-16/10 bg-[#F7F5F0] rounded-xl animate-pulse" />
              <div className="h-5 w-2/3 bg-[#F7F5F0] rounded animate-pulse" />
              <div className="h-4 w-1/2 bg-[#F7F5F0] rounded animate-pulse" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E8E0D3] rounded-2xl p-12 text-center shadow-[0_1px_3px_rgba(23,23,23,0.03)]">
          <p className="text-base font-semibold text-[#171717] mb-1">
            {showArchived
              ? 'Nenhum projeto arquivado encontrado'
              : search || statusFilter !== 'Todos'
                ? 'Nenhum projeto corresponde aos filtros'
                : 'Sua carteira de projetos está vazia'}
          </p>
          <p className="text-sm text-[#77736D] mb-6 max-w-md mx-auto">
            {showArchived
              ? 'Projetos arquivados permanecem salvos aqui caso precise consultá-los futuramente.'
              : 'Cadastre um novo projeto para acompanhar etapas, prazos e enviar fotos aos clientes.'}
          </p>
          {!showArchived && !search && statusFilter === 'Todos' && (
            <button
              type="button"
              onClick={onNewProject}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-[#171717] text-white text-sm font-medium rounded-xl hover:bg-[#292929] transition-colors"
            >
              <Plus className="w-4 h-4 text-[#B69A70]" />
              <span>Novo Projeto</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((project) => (
            <article
              key={project.id}
              className="group bg-white border border-[#E8E0D3] rounded-2xl overflow-hidden flex flex-col shadow-[0_1px_3px_rgba(23,23,23,0.03)] hover:border-[#B69A70] transition-all duration-200"
            >
              <button
                type="button"
                onClick={() => onOpenProject(project.id)}
                className="text-left flex-1 flex flex-col w-full"
              >
                <div className="aspect-16/10 w-full bg-[#F7F5F0] border-b border-[#E8E0D3] overflow-hidden flex items-center justify-center">
                  {project.coverPhotoUrl ? (
                    <img
                      src={project.coverPhotoUrl}
                      alt={project.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  ) : (
                    <div className="text-center px-4 flex flex-col items-center gap-1.5">
                      <ImageIcon className="w-5 h-5 text-[#B69A70]" />
                      <p className="text-xs font-medium text-[#77736D]">{project.projectType}</p>
                    </div>
                  )}
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between gap-4 w-full">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-lg font-semibold text-[#171717] leading-snug tracking-tight">
                        {project.name}
                      </h3>
                      <StatusText status={project.status} />
                    </div>
                    <p className="text-sm text-[#77736D] mt-1 truncate">{project.clientName}</p>
                    {project.address && (
                      <p className="text-xs text-[#77736D]/85 mt-0.5 truncate">{project.address}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#77736D] pt-3 border-t border-[#F7F5F0]">
                    <span>{project.projectType}</span>
                    {project.expectedEndDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Prev. {formatDateBr(project.expectedEndDate)}
                        </span>
                      </>
                    )}
                    {project.shareEnabled && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#8F7349] font-medium">Link ativo</span>
                      </>
                    )}
                  </div>
                </div>
              </button>

              <div className="px-4 py-2.5 bg-[#F7F5F0]/70 border-t border-[#E8E0D3] flex items-center justify-end gap-1">
                <button
                  type="button"
                  onClick={() => onEditProject(project)}
                  aria-label={`Editar ${project.name}`}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-medium text-[#77736D] hover:text-[#171717] hover:bg-[#E8E0D3]/50 rounded-lg transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleArchive(project)}
                  aria-label={project.archived ? `Restaurar ${project.name}` : `Arquivar ${project.name}`}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-medium text-[#77736D] hover:text-[#171717] hover:bg-[#E8E0D3]/50 rounded-lg transition-colors"
                >
                  {project.archived ? (
                    <>
                      <ArchiveRestore className="w-3.5 h-3.5" />
                      <span>Restaurar</span>
                    </>
                  ) : (
                    <>
                      <Archive className="w-3.5 h-3.5" />
                      <span>Arquivar</span>
                    </>
                  )}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
