import { ArrowUpRight, CalendarClock, CheckSquare, Image as ImageIcon, Plus, Square } from 'lucide-react';
import { formatDateBr, getDeadlineState } from '../lib/format';
import type { Deadline, Project, UserProfile } from '../types';
import { StatusText } from './StatusText';

export function DashboardView({
  profile,
  projects,
  deadlines,
  loading,
  onNewProject,
  onOpenProject,
  onNavigateProjects,
  onNavigateDeadlines,
  onToggleDeadline,
}: {
  profile: UserProfile | null;
  projects: Project[];
  deadlines: Deadline[];
  loading: boolean;
  onNewProject: () => void;
  onOpenProject: (projectId: string) => void;
  onNavigateProjects: () => void;
  onNavigateDeadlines: () => void;
  onToggleDeadline: (deadline: Deadline) => Promise<void>;
}) {
  const activeProjects = projects.filter((p) => !p.archived);
  const inProgressCount = activeProjects.filter((p) => p.status === 'Em andamento').length;
  const awaitingApprovalCount = activeProjects.filter(
    (p) => p.status === 'Aguardando aprovação',
  ).length;
  const completedCount = activeProjects.filter((p) => p.status === 'Concluído').length;

  const recentProjects = activeProjects.slice(0, 4);
  const upcomingDeadlines = deadlines.filter((d) => !d.completed).slice(0, 6);

  const metrics = [
    { label: 'Total de projetos', value: activeProjects.length },
    { label: 'Em andamento', value: inProgressCount },
    { label: 'Concluídos', value: completedCount },
    { label: 'Aguardando aprovação', value: awaitingApprovalCount },
  ];

  const firstName = profile?.displayName?.split(' ')[0] || 'Arquiteto';

  return (
    <div className="space-y-10">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-6 border-b border-[#E8E0D3]">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 text-xs font-medium text-[#77736D]">
            <span className="w-5 h-[1.5px] bg-[#B69A70]" aria-hidden="true" />
            <span>{profile?.studioName || 'Painel do Escritório'}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#171717] tracking-[-0.02em]">
            Olá, {firstName}
          </h1>
          <p className="text-sm text-[#77736D]">
            Visão geral do escritório, obras em andamento e entregas prioritárias.
          </p>
        </div>

        <button
          type="button"
          onClick={onNewProject}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] bg-[#171717] text-white text-sm font-medium rounded-xl hover:bg-[#292929] shadow-[0_1px_3px_rgba(23,23,23,0.08)] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 text-[#B69A70]" />
          <span>Novo Projeto</span>
        </button>
      </div>

      {/* 4-Column Architectural KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="bg-white border border-[#E8E0D3] rounded-2xl p-6 shadow-[0_1px_3px_rgba(23,23,23,0.03)] flex flex-col justify-between"
          >
            <span className="text-xs font-medium text-[#77736D]">{metric.label}</span>
            {loading ? (
              <div className="h-9 w-16 bg-[#F7F5F0] rounded-lg animate-pulse mt-4" />
            ) : (
              <span className="text-3xl sm:text-4xl font-semibold text-[#171717] tabular-nums tracking-tight mt-4">
                {metric.value}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Recent Projects Visual Grid + Upcoming Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Recent Projects with Large Cover Cards */}
        <section className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#171717] tracking-tight">
              Últimos projetos adicionados
            </h2>
            <button
              type="button"
              onClick={onNavigateProjects}
              className="text-xs font-medium text-[#77736D] hover:text-[#171717] inline-flex items-center gap-1 min-h-[36px] px-2.5 -mr-2 rounded-lg hover:bg-[#E8E0D3]/45 transition-colors whitespace-nowrap"
            >
              <span>Ver portfólio completo</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {[1, 2].map((i) => (
                <div key={i} className="bg-white border border-[#E8E0D3] rounded-2xl p-5 space-y-4">
                  <div className="aspect-16/10 bg-[#F7F5F0] rounded-xl animate-pulse" />
                  <div className="h-5 w-2/3 bg-[#F7F5F0] rounded animate-pulse" />
                  <div className="h-4 w-1/2 bg-[#F7F5F0] rounded animate-pulse" />
                </div>
              ))}
            </div>
          ) : recentProjects.length === 0 ? (
            <div className="bg-white border border-[#E8E0D3] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(23,23,23,0.03)]">
              <div className="aspect-21/9 max-h-52 w-full bg-[#E8E0D3] relative overflow-hidden">
                <img
                  src="/src/assets/images/architectural_concrete_detail_1796909946930.jpg"
                  alt="Arquitetura contemporânea em concreto e madeira"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#171717]/60 via-transparent to-transparent" />
              </div>
              <div className="p-8 text-center">
                <p className="text-base font-semibold text-[#171717] mb-1.5">
                  Comece sua galeria de projetos
                </p>
                <p className="text-sm text-[#77736D] mb-6 max-w-md mx-auto leading-relaxed">
                  Cadastre seu primeiro projeto para organizar cliente, imagens da obra, atualizações e link exclusivo de acompanhamento.
                </p>
                <button
                  type="button"
                  onClick={onNewProject}
                  className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-[#171717] rounded-xl hover:bg-[#292929] transition-colors"
                >
                  <Plus className="w-4 h-4 text-[#B69A70]" />
                  <span>Cadastrar primeiro projeto</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {recentProjects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => onOpenProject(project.id)}
                  className="group text-left bg-white border border-[#E8E0D3] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(23,23,23,0.03)] hover:border-[#B69A70] transition-all duration-200 flex flex-col"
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
                      <div className="flex flex-col items-center gap-1.5 px-4 text-center">
                        <ImageIcon className="w-5 h-5 text-[#B69A70]" />
                        <span className="text-xs font-medium text-[#77736D]">
                          {project.projectType}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-3 w-full">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-base font-semibold text-[#171717] group-hover:text-[#171717] leading-snug">
                          {project.name}
                        </h3>
                        <StatusText status={project.status} />
                      </div>
                      <p className="text-sm text-[#77736D] mt-1 truncate">{project.clientName}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#77736D] pt-3 border-t border-[#F7F5F0]">
                      <span>{project.projectType}</span>
                      {project.address && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[140px]">{project.address}</span>
                        </>
                      )}
                      {project.expectedEndDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatDateBr(project.expectedEndDate)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming Deadlines */}
        <section className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#171717] tracking-tight">
              Próximos prazos
            </h2>
            <button
              type="button"
              onClick={onNavigateDeadlines}
              className="text-xs font-medium text-[#77736D] hover:text-[#171717] inline-flex items-center gap-1 min-h-[36px] px-2.5 -mr-2 rounded-lg hover:bg-[#E8E0D3]/45 transition-colors whitespace-nowrap"
            >
              <span>Gerenciar</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="bg-white border border-[#E8E0D3] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(23,23,23,0.03)]">
            {loading ? (
              <div className="divide-y divide-[#F7F5F0]">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="p-5 space-y-2">
                    <div className="h-4 w-44 bg-[#F7F5F0] rounded animate-pulse" />
                    <div className="h-3 w-28 bg-[#F7F5F0] rounded animate-pulse" />
                  </div>
                ))}
              </div>
            ) : upcomingDeadlines.length === 0 ? (
              <div className="p-8 text-center">
                <div className="w-10 h-10 rounded-xl bg-[#F7F5F0] border border-[#E8E0D3] flex items-center justify-center mx-auto mb-3">
                  <CalendarClock className="w-5 h-5 text-[#B69A70]" />
                </div>
                <p className="text-sm font-medium text-[#171717] mb-1">Sem prazos pendentes</p>
                <p className="text-xs text-[#77736D] mb-4 leading-relaxed">
                  Cadastre entregas técnicas, aprovações ou visitas de obra.
                </p>
                <button
                  type="button"
                  onClick={onNavigateDeadlines}
                  className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs font-medium text-[#171717] bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl hover:bg-[#E8E0D3]/50 transition-colors"
                >
                  <span>Adicionar prazo</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#F7F5F0]">
                {upcomingDeadlines.map((deadline) => {
                  const state = getDeadlineState(deadline.dueDate, deadline.completed);
                  return (
                    <div
                      key={deadline.id}
                      className="px-4 py-3.5 flex items-center gap-2 hover:bg-[#F7F5F0]/60 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleDeadline(deadline)}
                        aria-label={`Marcar "${deadline.title}" como concluído`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#77736D] hover:text-[#171717] hover:bg-[#E8E0D3]/40 transition-colors shrink-0"
                      >
                        {deadline.completed ? (
                          <CheckSquare className="w-5 h-5 text-[#16A34A]" />
                        ) : (
                          <Square className="w-5 h-5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenProject(deadline.projectId)}
                        className="flex-1 min-w-0 text-left py-1"
                      >
                        <p className="text-sm font-medium text-[#171717] truncate">
                          {deadline.title}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-[#77736D] mt-0.5">
                          <span className="truncate">{deadline.projectName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums shrink-0">
                            {formatDateBr(deadline.dueDate)}
                          </span>
                        </div>
                      </button>

                      <span
                        className={`text-xs font-medium whitespace-nowrap shrink-0 pr-1 ${
                          state.tone === 'overdue'
                            ? 'text-[#DC2626]'
                            : state.tone === 'soon'
                              ? 'text-[#8F7349]'
                              : 'text-[#77736D]'
                        }`}
                      >
                        {state.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
