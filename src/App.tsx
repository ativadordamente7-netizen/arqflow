/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  Building2,
  CalendarClock,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
} from 'lucide-react';
import { AuthView, EmailVerificationGate } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { DeadlinesView } from './components/DeadlinesView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProfileSettingsModal } from './components/ProfileSettingsModal';
import { ProjectDetailView } from './components/ProjectDetailView';
import { ProjectFormModal } from './components/ProjectFormModal';
import { ProjectsListView } from './components/ProjectsListView';
import { PublicShareView } from './components/PublicShareView';
import { ToastContainer, type ToastMessage } from './components/Toast';
import { auth } from './lib/firebase';
import {
  createDeadline,
  createProject,
  deleteDeadline,
  ensureUserProfile,
  setProjectArchived,
  subscribeDeadlines,
  subscribeProjects,
  toggleDeadlineCompleted,
  updateProjectDetails,
  updateUserProfile,
} from './lib/firestoreService';
import type { Deadline, Project, ProjectInput, UserProfile } from './types';

type NavSection = 'dashboard' | 'projects' | 'deadlines';

function getShareTokenFromUrl(): string | null {
  const match = window.location.pathname.match(/^\/share\/([a-zA-Z0-9_-]{24,64})\/?$/);
  return match ? match[1] : null;
}

function ArqflowWorkspace() {
  const [urlShareToken] = useState<string | null>(() => getShareTokenFromUrl());
  const [previewShareToken, setPreviewShareToken] = useState<string | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [verificationTick, setVerificationTick] = useState(0);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [deadlines, setDeadlines] = useState<Deadline[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [section, setSection] = useState<NavSection>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    if (urlShareToken) return;
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, [urlShareToken, verificationTick]);

  const uid = user?.uid ?? '';
  const emailVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (urlShareToken || !authReady || !uid || !emailVerified) {
      setProjects([]);
      setDeadlines([]);
      setProfile(null);
      setDataLoading(false);
      return;
    }

    let cancelled = false;
    setDataLoading(true);
    let projectsReady = false;
    let deadlinesReady = false;

    ensureUserProfile(uid, user?.displayName || '', user?.email || '')
      .then((loadedProfile) => {
        if (!cancelled) setProfile(loadedProfile);
      })
      .catch((err) => {
        if (!cancelled) {
          notify('error', err instanceof Error ? err.message : 'Erro ao carregar perfil.');
        }
      });

    const unsubProjects = subscribeProjects(
      uid,
      (list) => {
        if (cancelled) return;
        setProjects(list);
        projectsReady = true;
        if (deadlinesReady) setDataLoading(false);
      },
      (err) => {
        if (cancelled) return;
        setDataLoading(false);
        notify('error', err.message || 'Erro ao carregar projetos.');
      },
    );

    const unsubDeadlines = subscribeDeadlines(
      uid,
      (list) => {
        if (cancelled) return;
        setDeadlines(list);
        deadlinesReady = true;
        if (projectsReady) setDataLoading(false);
      },
      (err) => {
        if (cancelled) return;
        setDataLoading(false);
        notify('error', err.message || 'Erro ao carregar prazos.');
      },
    );

    return () => {
      cancelled = true;
      unsubProjects();
      unsubDeadlines();
    };
  }, [urlShareToken, authReady, uid, emailVerified, user?.displayName, user?.email, notify]);

  // Public client view (no authentication required)
  if (urlShareToken) {
    return <PublicShareView shareToken={urlShareToken} />;
  }

  // Architect previewing client share page
  if (previewShareToken) {
    return (
      <PublicShareView
        shareToken={previewShareToken}
        isArchitectPreview
        onExitPreview={() => setPreviewShareToken(null)}
      />
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F5F0] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <p className="text-lg font-semibold tracking-tight text-[#171717]">ARQFLOW</p>
          <p className="text-xs text-[#77736D]">Carregando ambiente...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthView />;
  }

  if (!user.emailVerified) {
    return (
      <EmailVerificationGate
        user={user}
        onVerified={() => setVerificationTick((v) => v + 1)}
      />
    );
  }

  const selectedProject = selectedProjectId
    ? projects.find((p) => p.id === selectedProjectId) ?? null
    : null;

  const studioName = profile?.studioName || '';

  const handleOpenNewProject = () => {
    setEditingProject(null);
    setProjectModalOpen(true);
  };

  const handleOpenEditProject = (project: Project) => {
    setEditingProject(project);
    setProjectModalOpen(true);
  };

  const handleSaveProject = async (input: ProjectInput) => {
    if (editingProject) {
      await updateProjectDetails(editingProject, input, studioName);
      notify('success', 'Projeto atualizado com sucesso.');
    } else {
      const createdId = await createProject(user.uid, input);
      setSelectedProjectId(createdId);
      setSection('projects');
      notify('success', 'Novo projeto criado.');
    }
  };

  const handleToggleArchive = async (project: Project) => {
    const nextArchived = !project.archived;
    await setProjectArchived(project.id, nextArchived);
    notify(
      'success',
      nextArchived ? 'Projeto arquivado.' : 'Projeto restaurado para ativos.',
    );
  };

  const handleCreateDeadline = async (data: {
    projectId: string;
    projectName: string;
    title: string;
    dueDate: string;
  }) => {
    await createDeadline(user.uid, data);
    notify('success', 'Prazo adicionado.');
  };

  const handleToggleDeadline = async (deadline: Deadline) => {
    await toggleDeadlineCompleted(deadline.id, !deadline.completed);
    notify(
      'success',
      deadline.completed ? 'Prazo reaberto.' : 'Prazo marcado como concluído.',
    );
  };

  const handleDeleteDeadline = async (deadlineId: string) => {
    await deleteDeadline(deadlineId);
    notify('success', 'Prazo removido.');
  };

  const handleSaveProfile = async (displayName: string, nextStudioName: string) => {
    await updateUserProfile(user.uid, displayName, nextStudioName, user.email || '');
    setProfile((prev) =>
      prev
        ? { ...prev, displayName, studioName: nextStudioName }
        : {
            uid: user.uid,
            displayName,
            studioName: nextStudioName,
            email: user.email || '',
          },
    );
    notify('success', 'Dados do escritório atualizados.');
  };

  const navigateTo = (target: NavSection) => {
    setSelectedProjectId(null);
    setSection(target);
  };

  const navItems: { key: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
    { key: 'dashboard', label: 'Painel', icon: LayoutDashboard },
    { key: 'projects', label: 'Projetos', icon: FolderKanban },
    { key: 'deadlines', label: 'Prazos', icon: CalendarClock },
  ];

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#171717] flex flex-col md:flex-row">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 md:shrink-0 bg-white border-r border-[#E8E0D3] sticky top-0 h-screen justify-between p-5">
        <div className="space-y-6">
          <div className="px-2 pt-1 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigateTo('dashboard')}
              className="text-lg font-semibold tracking-tight text-[#171717] whitespace-nowrap"
            >
              ARQFLOW
            </button>
            <span className="w-4 h-[1.5px] bg-[#B69A70]" aria-hidden="true" />
          </div>

          <button
            type="button"
            onClick={handleOpenNewProject}
            className="w-full h-11 px-4 inline-flex items-center justify-center gap-2 bg-[#171717] text-white text-sm font-medium rounded-xl hover:bg-[#292929] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-[#B69A70]" />
            <span>Novo Projeto</span>
          </button>

          <nav className="space-y-1" aria-label="Navegação principal">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = !selectedProject && section === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => navigateTo(item.key)}
                  className={`w-full h-11 px-3 flex items-center gap-3 text-sm font-medium rounded-xl transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#F7F5F0] text-[#171717] border border-[#E8E0D3]'
                      : 'text-[#77736D] hover:text-[#171717] hover:bg-[#F7F5F0]/60'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#B69A70]' : ''}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-[#E8E0D3] space-y-1">
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            className="w-full px-3 py-2.5 flex items-center gap-3 rounded-xl text-left hover:bg-[#F7F5F0] transition-colors"
          >
            <div className="w-8 h-8 rounded-lg bg-[#F7F5F0] border border-[#E8E0D3] flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4 text-[#B69A70]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-[#171717] truncate">
                {profile?.displayName || user.displayName || 'Arquiteto'}
              </p>
              <p className="text-[11px] text-[#77736D] truncate">
                {profile?.studioName || 'Configurar escritório'}
              </p>
            </div>
            <Settings className="w-3.5 h-3.5 text-[#77736D] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full h-10 px-3 flex items-center gap-3 text-xs font-medium text-[#77736D] hover:text-[#171717] hover:bg-[#F7F5F0] rounded-xl transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sair da conta</span>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top Bar (<= 52px) */}
      <header className="md:hidden sticky top-0 z-30 h-[52px] bg-white/95 backdrop-blur-md border-b border-[#E8E0D3] px-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className="text-base font-semibold tracking-tight text-[#171717] whitespace-nowrap"
          >
            ARQFLOW
          </button>
          <span className="w-3.5 h-[1.5px] bg-[#B69A70]" aria-hidden="true" />
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            aria-label="Configurações do escritório"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#77736D] hover:text-[#171717]"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            aria-label="Sair da conta"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#77736D] hover:text-[#171717]"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 px-4 sm:px-8 lg:px-10 py-6 sm:py-8 pb-24 md:pb-12">
        <div className="max-w-6xl mx-auto">
          {selectedProject ? (
            <ProjectDetailView
              uid={user.uid}
              studioName={studioName}
              project={selectedProject}
              deadlines={deadlines}
              onBack={() => setSelectedProjectId(null)}
              onEditProject={handleOpenEditProject}
              onToggleArchive={handleToggleArchive}
              onCreateDeadline={handleCreateDeadline}
              onToggleDeadline={handleToggleDeadline}
              onDeleteDeadline={handleDeleteDeadline}
              onOpenSharePreview={(token) => setPreviewShareToken(token)}
              onNotify={notify}
            />
          ) : section === 'dashboard' ? (
            <DashboardView
              profile={profile}
              projects={projects}
              deadlines={deadlines}
              loading={dataLoading}
              onNewProject={handleOpenNewProject}
              onOpenProject={(id) => setSelectedProjectId(id)}
              onNavigateProjects={() => setSection('projects')}
              onNavigateDeadlines={() => setSection('deadlines')}
              onToggleDeadline={handleToggleDeadline}
            />
          ) : section === 'projects' ? (
            <ProjectsListView
              projects={projects}
              loading={dataLoading}
              onNewProject={handleOpenNewProject}
              onOpenProject={(id) => setSelectedProjectId(id)}
              onEditProject={handleOpenEditProject}
              onToggleArchive={handleToggleArchive}
            />
          ) : (
            <DeadlinesView
              projects={projects}
              deadlines={deadlines}
              loading={dataLoading}
              onCreateDeadline={handleCreateDeadline}
              onToggleDeadline={handleToggleDeadline}
              onDeleteDeadline={handleDeleteDeadline}
              onOpenProject={(id) => setSelectedProjectId(id)}
            />
          )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (64px) */}
      <nav
        aria-label="Navegação móvel"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-[#E8E0D3] grid grid-cols-4 items-center px-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = !selectedProject && section === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => navigateTo(item.key)}
              className={`h-full flex flex-col items-center justify-center gap-1 transition-colors ${
                active ? 'text-[#171717] font-semibold' : 'text-[#77736D]'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'text-[#B69A70]' : ''}`} />
              <span className="text-[11px] leading-none">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={handleOpenNewProject}
          className="h-full flex flex-col items-center justify-center gap-1 text-[#171717] font-medium"
        >
          <Plus className="w-5 h-5 text-[#B69A70]" />
          <span className="text-[11px] leading-none">Novo</span>
        </button>
      </nav>

      {/* Modals */}
      {projectModalOpen && (
        <ProjectFormModal
          initialProject={editingProject}
          onClose={() => {
            setProjectModalOpen(false);
            setEditingProject(null);
          }}
          onSubmit={handleSaveProject}
        />
      )}

      {profileModalOpen && profile && (
        <ProfileSettingsModal
          profile={profile}
          onClose={() => setProfileModalOpen(false)}
          onSave={handleSaveProfile}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ArqflowWorkspace />
    </ErrorBoundary>
  );
}
