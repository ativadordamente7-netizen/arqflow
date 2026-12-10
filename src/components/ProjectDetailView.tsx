import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowUpDown,
  Calendar,
  Check,
  CheckSquare,
  Copy,
  Edit3,
  ExternalLink,
  ImagePlus,
  Link2,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  Square,
  Star,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import {
  addProjectPhoto,
  addProjectUpdate,
  deleteProjectPhotoRecord,
  deleteProjectUpdate,
  disableShareLink,
  enableOrCreateShareLink,
  regenerateShareLink,
  setProjectCoverPhoto,
  subscribeProjectPhotos,
  subscribeProjectUpdates,
  updateProjectDetails,
  updateProjectPhotoCaption,
} from '../lib/firestoreService';
import { buildWhatsAppShareUrl, formatDateBr, getDeadlineState, todayIsoDate } from '../lib/format';
import { deleteProjectMedia, uploadProjectMedia } from '../lib/media';
import {
  FIELD_LIMITS,
  PROJECT_STATUSES,
  type Deadline,
  type Project,
  type ProjectPhoto,
  type ProjectStatus,
  type ProjectUpdate,
} from '../types';
import { LightboxModal, type LightboxPhoto } from './LightboxModal';
import { StatusText } from './StatusText';

type DetailTab = 'overview' | 'gallery' | 'updates' | 'share';

export function ProjectDetailView({
  uid,
  studioName,
  project,
  deadlines,
  onBack,
  onEditProject,
  onToggleArchive,
  onCreateDeadline,
  onToggleDeadline,
  onDeleteDeadline,
  onOpenSharePreview,
  onNotify,
}: {
  uid: string;
  studioName: string;
  project: Project;
  deadlines: Deadline[];
  onBack: () => void;
  onEditProject: (project: Project) => void;
  onToggleArchive: (project: Project) => Promise<void>;
  onCreateDeadline: (data: {
    projectId: string;
    projectName: string;
    title: string;
    dueDate: string;
  }) => Promise<void>;
  onToggleDeadline: (deadline: Deadline) => Promise<void>;
  onDeleteDeadline: (deadlineId: string) => Promise<void>;
  onOpenSharePreview: (token: string) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [photos, setPhotos] = useState<ProjectPhoto[]>([]);
  const [updates, setUpdates] = useState<ProjectUpdate[]>([]);
  const [loadingMedia, setLoadingMedia] = useState(true);

  // Gallery state
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoTakenAt, setPhotoTakenAt] = useState(todayIsoDate());
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number } | null>(
    null,
  );
  const [isDragging, setIsDragging] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [editingCaption, setEditingCaption] = useState('');
  const [editingDate, setEditingDate] = useState('');
  const [confirmDeletePhotoId, setConfirmDeletePhotoId] = useState<string | null>(null);
  const [settingCoverId, setSettingCoverId] = useState<string | null>(null);

  // Lightbox state
  const [lightboxPhotos, setLightboxPhotos] = useState<LightboxPhoto[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Updates composer state
  const [updateText, setUpdateText] = useState('');
  const [updateDate, setUpdateDate] = useState(todayIsoDate());
  const [updateFile, setUpdateFile] = useState<File | null>(null);
  const [postingUpdate, setPostingUpdate] = useState(false);
  const updateFileRef = useRef<HTMLInputElement | null>(null);

  // Deadlines state
  const [deadlineTitle, setDeadlineTitle] = useState('');
  const [deadlineDate, setDeadlineDate] = useState(todayIsoDate());
  const [addingDeadline, setAddingDeadline] = useState(false);

  // Share state
  const [shareBusy, setShareBusy] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);

  useEffect(() => {
    setLoadingMedia(true);
    let photosLoaded = false;
    let updatesLoaded = false;

    const unsubPhotos = subscribeProjectPhotos(
      project.id,
      (list) => {
        setPhotos(list);
        photosLoaded = true;
        if (updatesLoaded) setLoadingMedia(false);
      },
      (err) => {
        setLoadingMedia(false);
        onNotify('error', err.message || 'Erro ao carregar fotografias.');
      },
    );

    const unsubUpdates = subscribeProjectUpdates(
      project.id,
      (list) => {
        setUpdates(list);
        updatesLoaded = true;
        if (photosLoaded) setLoadingMedia(false);
      },
      (err) => {
        setLoadingMedia(false);
        onNotify('error', err.message || 'Erro ao carregar atualizações.');
      },
    );

    return () => {
      unsubPhotos();
      unsubUpdates();
    };
  }, [project.id, onNotify]);

  const projectDeadlines = deadlines.filter((d) => d.projectId === project.id);

  const sortedPhotos = [...photos].sort((a, b) => {
    if (a.takenAt !== b.takenAt) {
      return sortOrder === 'desc'
        ? b.takenAt.localeCompare(a.takenAt)
        : a.takenAt.localeCompare(b.takenAt);
    }
    const tA = a.createdAt?.toMillis?.() ?? 0;
    const tB = b.createdAt?.toMillis?.() ?? 0;
    return sortOrder === 'desc' ? tB - tA : tA - tB;
  });

  const shareUrl = project.shareToken
    ? `${window.location.origin}/share/${project.shareToken}`
    : '';

  const handleStatusChange = async (nextStatus: ProjectStatus) => {
    if (nextStatus === project.status) return;
    setStatusUpdating(true);
    try {
      await updateProjectDetails(
        project,
        {
          name: project.name,
          clientName: project.clientName,
          clientContact: project.clientContact,
          projectType: project.projectType,
          address: project.address,
          description: project.description,
          startDate: project.startDate,
          expectedEndDate: project.expectedEndDate,
          status: nextStatus,
        },
        studioName,
      );
      onNotify('success', `Status atualizado para "${nextStatus}".`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao atualizar status.');
    } finally {
      setStatusUpdating(false);
    }
  };

  const handlePhotoUpload = async (files: FileList | File[] | null) => {
    if (!files) return;
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      onNotify('error', 'Selecione arquivos de imagem válidos (JPEG, PNG ou WebP).');
      return;
    }

    setUploadProgress({ current: 0, total: imageFiles.length });
    let uploadedCount = 0;
    let coverAssigned = Boolean(project.coverPhotoUrl);

    try {
      for (const file of imageFiles) {
        setUploadProgress({ current: uploadedCount + 1, total: imageFiles.length });
        const { mediaKey, imageUrl } = await uploadProjectMedia(file);
        const projectForUpload = coverAssigned
          ? { ...project, coverPhotoUrl: project.coverPhotoUrl || imageUrl }
          : project;

        await addProjectPhoto(uid, projectForUpload, {
          imageUrl,
          mediaKey,
          caption: photoCaption.trim(),
          takenAt: photoTakenAt || todayIsoDate(),
        });
        coverAssigned = true;
        uploadedCount += 1;
      }
      setPhotoCaption('');
      if (photoInputRef.current) photoInputRef.current.value = '';
      onNotify(
        'success',
        uploadedCount === 1
          ? 'Fotografia adicionada à galeria.'
          : `${uploadedCount} fotografias adicionadas à galeria.`,
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Falha no envio da fotografia.');
    } finally {
      setUploadProgress(null);
    }
  };

  const handleSetCover = async (photo: ProjectPhoto) => {
    if (project.coverPhotoUrl === photo.imageUrl) return;
    setSettingCoverId(photo.id);
    try {
      await setProjectCoverPhoto(project.id, photo.imageUrl);
      onNotify('success', 'Foto principal do projeto atualizada.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao definir foto principal.');
    } finally {
      setSettingCoverId(null);
    }
  };

  const handleSavePhotoCaption = async (photo: ProjectPhoto) => {
    try {
      await updateProjectPhotoCaption(project, photo.id, editingCaption, editingDate);
      setEditingPhotoId(null);
      onNotify('success', 'Legenda e data atualizadas.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao atualizar legenda.');
    }
  };

  const handleDeletePhoto = async (photo: ProjectPhoto) => {
    try {
      await deleteProjectPhotoRecord(project, photo, photos);
      await deleteProjectMedia(photo.mediaKey).catch(() => undefined);
      setConfirmDeletePhotoId(null);
      onNotify('success', 'Fotografia removida.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao excluir fotografia.');
    }
  };

  const handlePostUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateText.trim()) {
      onNotify('error', 'Escreva o texto da atualização.');
      return;
    }

    setPostingUpdate(true);
    try {
      let photoUrl = '';
      let uploadedCaption = '';
      if (updateFile) {
        const media = await uploadProjectMedia(updateFile);
        photoUrl = media.imageUrl;
        uploadedCaption = `Registro da atualização (${formatDateBr(updateDate || todayIsoDate())})`;
        await addProjectPhoto(uid, project, {
          imageUrl: media.imageUrl,
          mediaKey: media.mediaKey,
          caption: updateText.trim().slice(0, FIELD_LIMITS.captionMax),
          takenAt: updateDate || todayIsoDate(),
        });
      }

      await addProjectUpdate(uid, project, {
        text: updateText.trim(),
        date: updateDate || todayIsoDate(),
        photoUrl,
        photoCaption: uploadedCaption,
      });

      setUpdateText('');
      setUpdateFile(null);
      if (updateFileRef.current) updateFileRef.current.value = '';
      onNotify('success', 'Atualização registrada no projeto.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao registrar atualização.');
    } finally {
      setPostingUpdate(false);
    }
  };

  const handleDeleteUpdate = async (updateId: string) => {
    try {
      await deleteProjectUpdate(project, updateId);
      onNotify('success', 'Atualização removida.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao excluir atualização.');
    }
  };

  const handleAddProjectDeadline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deadlineTitle.trim()) return;
    setAddingDeadline(true);
    try {
      await onCreateDeadline({
        projectId: project.id,
        projectName: project.name,
        title: deadlineTitle.trim(),
        dueDate: deadlineDate || todayIsoDate(),
      });
      setDeadlineTitle('');
    } finally {
      setAddingDeadline(false);
    }
  };

  const handleGenerateOrEnableShare = async () => {
    setShareBusy(true);
    try {
      await enableOrCreateShareLink(uid, project, studioName);
      onNotify('success', 'Link de compartilhamento ativado.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao gerar link.');
    } finally {
      setShareBusy(false);
    }
  };

  const handleDisableShare = async () => {
    setShareBusy(true);
    try {
      await disableShareLink(project);
      onNotify('success', 'Link de compartilhamento desativado.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao desativar link.');
    } finally {
      setShareBusy(false);
    }
  };

  const handleRegenerateShare = async () => {
    setShareBusy(true);
    try {
      await regenerateShareLink(uid, project, studioName);
      onNotify('success', 'Novo link gerado. O link anterior foi revogado.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao gerar novo link.');
    } finally {
      setShareBusy(false);
    }
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      onNotify('success', 'Link copiado para a área de transferência.');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onNotify('error', 'Não foi possível copiar automaticamente. Copie o link manualmente.');
    }
  };

  const openPhotoLightbox = (photoList: ProjectPhoto[], index: number) => {
    setLightboxPhotos(photoList);
    setLightboxIndex(index);
  };

  return (
    <div className="space-y-8">
      {/* Top Breadcrumb & Architectural Cover Showcase */}
      <div className="space-y-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#77736D] hover:text-[#171717] self-start min-h-[36px] px-2.5 -ml-2 rounded-lg hover:bg-[#E8E0D3]/45 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar para projetos</span>
        </button>

        <div className="bg-white border border-[#E8E0D3] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(23,23,23,0.03)]">
          {project.coverPhotoUrl && (
            <button
              type="button"
              onClick={() => {
                const idx = sortedPhotos.findIndex((p) => p.imageUrl === project.coverPhotoUrl);
                if (idx >= 0) {
                  openPhotoLightbox(sortedPhotos, idx);
                } else {
                  setLightboxPhotos([
                    {
                      id: 'cover',
                      imageUrl: project.coverPhotoUrl,
                      caption: project.name,
                      takenAt: project.startDate || todayIsoDate(),
                    },
                  ]);
                  setLightboxIndex(0);
                }
              }}
              className="w-full h-56 sm:h-72 bg-[#F7F5F0] border-b border-[#E8E0D3] overflow-hidden block relative group"
              aria-label="Ampliar imagem de capa do projeto"
            >
              <img
                src={project.coverPhotoUrl}
                alt={`Capa do projeto ${project.name}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-[1.01] transition-transform duration-300"
              />
            </button>
          )}

          <div className="p-6 sm:p-8 flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-medium text-[#8F7349]">{project.projectType}</span>
                <span aria-hidden="true" className="text-[#E8E0D3]">·</span>
                <StatusText status={project.status} />
                {project.archived && (
                  <>
                    <span aria-hidden="true" className="text-[#E8E0D3]">·</span>
                    <span className="text-[#92400E] font-medium">Arquivado</span>
                  </>
                )}
              </div>

              <h1 className="text-2xl sm:text-4xl font-semibold text-[#171717] tracking-[-0.02em]">
                {project.name}
              </h1>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#77736D]">
                <span className="inline-flex items-center gap-1.5">
                  <User className="w-4 h-4 text-[#B69A70] shrink-0" />
                  <span>{project.clientName}</span>
                </span>
                {project.address && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#B69A70] shrink-0" />
                    <span>{project.address}</span>
                  </span>
                )}
                {(project.startDate || project.expectedEndDate) && (
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums">
                    <Calendar className="w-4 h-4 text-[#B69A70] shrink-0" />
                    <span>
                      {project.startDate ? formatDateBr(project.startDate) : '—'}
                      {' → '}
                      {project.expectedEndDate ? formatDateBr(project.expectedEndDate) : 'Sem prazo'}
                    </span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('share')}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#171717] text-white text-xs font-medium rounded-xl hover:bg-[#292929] transition-colors whitespace-nowrap"
              >
                <Share2 className="w-4 h-4 text-[#B69A70]" />
                <span>{project.shareEnabled ? 'Link ativo' : 'Compartilhar com cliente'}</span>
              </button>
              <button
                type="button"
                onClick={() => onEditProject(project)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-[#F7F5F0] border border-[#E8E0D3] text-[#171717] text-xs font-medium rounded-xl hover:border-[#B69A70] transition-colors whitespace-nowrap"
              >
                <Edit3 className="w-4 h-4" />
                <span>Editar</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleArchive(project)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-white border border-[#E8E0D3] text-[#77736D] text-xs font-medium rounded-xl hover:text-[#171717] hover:border-[#B69A70] transition-colors whitespace-nowrap"
              >
                {project.archived ? (
                  <>
                    <ArchiveRestore className="w-4 h-4" />
                    <span>Restaurar</span>
                  </>
                ) : (
                  <>
                    <Archive className="w-4 h-4" />
                    <span>Arquivar</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#E8E0D3]/60 rounded-xl overflow-x-auto">
        {[
          { key: 'overview', label: 'Visão Geral' },
          { key: 'gallery', label: `Galeria (${photos.length})` },
          { key: 'updates', label: `Atualizações (${updates.length})` },
          { key: 'share', label: 'Link do Cliente' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as DetailTab)}
            className={`px-4 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tab.key
                ? 'bg-white text-[#171717] shadow-xs'
                : 'text-[#77736D] hover:text-[#171717]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-[#E8E0D3] rounded-2xl p-6 sm:p-7 space-y-5 shadow-[0_1px_3px_rgba(23,23,23,0.03)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#F7F5F0]">
                <h2 className="text-base font-semibold text-[#171717]">Ficha Técnica</h2>
                <div className="flex items-center gap-2">
                  <label htmlFor="quick-status" className="text-xs text-[#77736D]">
                    Status:
                  </label>
                  <select
                    id="quick-status"
                    value={project.status}
                    disabled={statusUpdating}
                    onChange={(e) => handleStatusChange(e.target.value as ProjectStatus)}
                    className="h-9 px-3 text-xs font-medium bg-[#F7F5F0] border border-[#E8E0D3] rounded-lg focus:outline-none focus:border-[#171717]"
                  >
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
                <div>
                  <dt className="text-xs text-[#77736D] mb-0.5">Cliente</dt>
                  <dd className="font-medium text-[#171717]">{project.clientName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#77736D] mb-0.5">Telefone ou contato</dt>
                  <dd className="font-medium text-[#171717]">
                    {project.clientContact || 'Não informado'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#77736D] mb-0.5">Categoria arquitetônica</dt>
                  <dd className="font-medium text-[#171717]">{project.projectType}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#77736D] mb-0.5">Datas (início / previsão)</dt>
                  <dd className="font-mono text-xs tabular-nums text-[#171717] pt-0.5">
                    {formatDateBr(project.startDate)} · {formatDateBr(project.expectedEndDate)}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#77736D] mb-0.5">Localização</dt>
                  <dd className="text-[#171717]">{project.address || 'Não informado'}</dd>
                </div>
                <div className="sm:col-span-2 pt-3 border-t border-[#F7F5F0]">
                  <dt className="text-xs text-[#77736D] mb-1.5">Descrição e escopo</dt>
                  <dd className="text-sm text-[#171717]/90 whitespace-pre-line leading-relaxed">
                    {project.description || 'Nenhuma descrição registrada para este projeto.'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#E8E0D3] rounded-2xl p-6 sm:p-7 space-y-4 shadow-[0_1px_3px_rgba(23,23,23,0.03)] self-start">
              <h2 className="text-base font-semibold text-[#171717]">Prazos deste projeto</h2>

              <form onSubmit={handleAddProjectDeadline} className="space-y-2.5">
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.deadlineTitleMax}
                  value={deadlineTitle}
                  onChange={(e) => setDeadlineTitle(e.target.value)}
                  placeholder="Novo prazo (ex.: Aprovação de revestimentos)"
                  className="w-full h-11 px-3.5 text-sm bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    required
                    value={deadlineDate}
                    onChange={(e) => setDeadlineDate(e.target.value)}
                    className="flex-1 h-11 px-3 text-sm font-mono tabular-nums bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
                  />
                  <button
                    type="submit"
                    disabled={addingDeadline}
                    className="h-11 px-4 inline-flex items-center gap-1.5 bg-[#171717] text-white text-xs font-medium rounded-xl hover:bg-[#292929] disabled:opacity-50 transition-colors shrink-0"
                  >
                    <Plus className="w-4 h-4 text-[#B69A70]" />
                    <span>Adicionar</span>
                  </button>
                </div>
              </form>

              {projectDeadlines.length === 0 ? (
                <p className="text-xs text-[#77736D] py-3">
                  Nenhum prazo vinculado a este projeto ainda.
                </p>
              ) : (
                <div className="divide-y divide-[#F7F5F0] pt-1">
                  {projectDeadlines.map((d) => {
                    const state = getDeadlineState(d.dueDate, d.completed);
                    return (
                      <div key={d.id} className="py-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleDeadline(d)}
                          aria-label={`Alternar conclusão de ${d.title}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#77736D] hover:bg-[#F7F5F0] hover:text-[#171717]"
                        >
                          {d.completed ? (
                            <CheckSquare className="w-4 h-4 text-[#16A34A]" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                        <div className="flex-1 min-w-0">
                          <p
                            className={`text-sm ${
                              d.completed ? 'line-through text-[#77736D]' : 'text-[#171717]'
                            }`}
                          >
                            {d.title}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-[#77736D]">
                            <span className="font-mono tabular-nums">
                              {formatDateBr(d.dueDate)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                state.tone === 'overdue'
                                  ? 'text-[#DC2626]'
                                  : state.tone === 'soon'
                                    ? 'text-[#8F7349]'
                                    : ''
                              }
                            >
                              {state.label}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteDeadline(d.id)}
                          aria-label={`Excluir prazo ${d.title}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#77736D] hover:text-[#DC2626] hover:bg-[#FEF2F2]"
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

          {/* Visual Gallery Preview Strip inside Overview */}
          <div className="bg-white border border-[#E8E0D3] rounded-2xl p-6 sm:p-7 space-y-4 shadow-[0_1px_3px_rgba(23,23,23,0.03)]">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#171717]">
                Galeria do projeto ({photos.length})
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('gallery')}
                className="text-xs font-medium text-[#77736D] hover:text-[#171717] inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg hover:bg-[#F7F5F0]"
              >
                <span>Gerenciar fotografias</span>
              </button>
            </div>

            {sortedPhotos.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#F7F5F0] border border-[#E8E0D3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-sm text-[#77736D]">
                  Nenhuma fotografia adicionada ainda. Envie imagens para definir a capa e montar a galeria.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('gallery')}
                  className="px-4 py-2.5 min-h-[42px] bg-[#171717] text-white text-xs font-medium rounded-xl hover:bg-[#292929] shrink-0"
                >
                  Enviar fotos
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {sortedPhotos.slice(0, 4).map((photo, index) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => openPhotoLightbox(sortedPhotos, index)}
                    className="aspect-4/3 rounded-xl overflow-hidden bg-[#F7F5F0] border border-[#E8E0D3] group"
                  >
                    <img
                      src={photo.imageUrl}
                      alt={photo.caption || project.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: GALLERY */}
      {activeTab === 'gallery' && (
        <div className="space-y-6">
          {/* Upload Panel with Drag-and-Drop */}
          <div className="bg-white border border-[#E8E0D3] rounded-2xl p-6 space-y-5 shadow-[0_1px_3px_rgba(23,23,23,0.03)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#171717]">Enviar fotografias</h2>
                <p className="text-xs text-[#77736D] mt-0.5">
                  Envie uma ou múltiplas imagens. Você também pode definir qualquer foto como capa principal do projeto.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-[#77736D] bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl hover:text-[#171717] self-start sm:self-auto"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>{sortOrder === 'desc' ? 'Mais recentes primeiro' : 'Mais antigas primeiro'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-8">
                <label className="block text-xs font-medium text-[#77736D] mb-1">
                  Legenda padrão para o envio (opcional)
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.captionMax}
                  value={photoCaption}
                  onChange={(e) => setPhotoCaption(e.target.value)}
                  placeholder="Ex.: Execução do forro de gesso na sala de estar"
                  className="w-full h-11 px-3.5 text-sm bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-medium text-[#77736D] mb-1">
                  Data do registro
                </label>
                <input
                  type="date"
                  value={photoTakenAt}
                  onChange={(e) => setPhotoTakenAt(e.target.value)}
                  className="w-full h-11 px-3 text-sm font-mono tabular-nums bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
                />
              </div>
            </div>

            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => handlePhotoUpload(e.target.files)}
              className="hidden"
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                void handlePhotoUpload(e.dataTransfer.files);
              }}
              className={`border border-dashed rounded-2xl p-6 text-center transition-colors ${
                isDragging
                  ? 'border-[#B69A70] bg-[#E8E0D3]/35'
                  : 'border-[#E8E0D3] bg-[#F7F5F0]/70 hover:border-[#B69A70]'
              }`}
            >
              <div className="flex flex-col items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-white border border-[#E8E0D3] flex items-center justify-center">
                  <Upload className="w-4 h-4 text-[#B69A70]" />
                </div>
                <p className="text-sm font-medium text-[#171717]">
                  {uploadProgress
                    ? `Enviando ${uploadProgress.current} de ${uploadProgress.total} fotografias...`
                    : 'Arraste suas fotografias aqui ou selecione do dispositivo'}
                </p>
                <p className="text-xs text-[#77736D]">
                  Suporta múltiplas imagens em JPEG, PNG ou WebP
                </p>
                <button
                  type="button"
                  disabled={Boolean(uploadProgress)}
                  onClick={() => photoInputRef.current?.click()}
                  className="mt-1 h-11 px-5 inline-flex items-center justify-center gap-2 bg-[#171717] text-white text-xs font-medium rounded-xl hover:bg-[#292929] disabled:opacity-50 transition-colors"
                >
                  <ImagePlus className="w-4 h-4 text-[#B69A70]" />
                  <span>{uploadProgress ? 'Enviando...' : 'Selecionar fotografias'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Photo Grid */}
          {loadingMedia ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-white border border-[#E8E0D3] rounded-2xl p-4 space-y-3">
                  <div className="aspect-4/3 bg-[#F7F5F0] rounded-xl animate-pulse" />
                  <div className="h-4 w-2/3 bg-[#F7F5F0] rounded animate-pulse" />
                </div>
              ))}
            </div>
          ) : sortedPhotos.length === 0 ? (
            <div className="bg-white border border-[#E8E0D3] rounded-2xl p-12 text-center shadow-[0_1px_3px_rgba(23,23,23,0.03)]">
              <div className="w-11 h-11 rounded-xl bg-[#F7F5F0] border border-[#E8E0D3] flex items-center justify-center mx-auto mb-3">
                <ImagePlus className="w-5 h-5 text-[#B69A70]" />
              </div>
              <p className="text-sm font-medium text-[#171717] mb-1">
                Nenhuma fotografia neste projeto
              </p>
              <p className="text-xs text-[#77736D] max-w-sm mx-auto">
                Envie fotos diretamente do celular ou computador para documentar o avanço da obra.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {sortedPhotos.map((photo, index) => {
                const isCover = project.coverPhotoUrl === photo.imageUrl;
                return (
                  <div
                    key={photo.id}
                    className={`bg-white border rounded-2xl overflow-hidden flex flex-col shadow-[0_1px_3px_rgba(23,23,23,0.03)] transition-colors ${
                      isCover ? 'border-[#B69A70]' : 'border-[#E8E0D3]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openPhotoLightbox(sortedPhotos, index)}
                      className="aspect-4/3 w-full bg-[#F7F5F0] overflow-hidden focus-visible:outline-2 focus-visible:outline-[#171717] group"
                    >
                      <img
                        src={photo.imageUrl}
                        alt={photo.caption || `Foto de ${project.name}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      />
                    </button>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      {editingPhotoId === photo.id ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            maxLength={FIELD_LIMITS.captionMax}
                            value={editingCaption}
                            onChange={(e) => setEditingCaption(e.target.value)}
                            placeholder="Legenda da foto"
                            className="w-full h-9 px-3 text-xs bg-[#F7F5F0] border border-[#E8E0D3] rounded-lg"
                          />
                          <input
                            type="date"
                            value={editingDate}
                            onChange={(e) => setEditingDate(e.target.value)}
                            className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-[#F7F5F0] border border-[#E8E0D3] rounded-lg"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingPhotoId(null)}
                              className="px-2.5 py-1.5 text-xs text-[#77736D] hover:text-[#171717]"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSavePhotoCaption(photo)}
                              className="px-3 py-1.5 text-xs font-medium bg-[#171717] text-white rounded-lg"
                            >
                              Salvar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <p className="text-xs font-mono tabular-nums text-[#77736D]">
                                {formatDateBr(photo.takenAt)}
                              </p>
                              {isCover && (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#8F7349]">
                                  <Star className="w-3 h-3 fill-[#B69A70] text-[#B69A70]" />
                                  <span>Foto principal</span>
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-[#171717] leading-snug">
                              {photo.caption || 'Sem legenda'}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-1 pt-2.5 border-t border-[#F7F5F0]">
                            <button
                              type="button"
                              disabled={isCover || settingCoverId === photo.id}
                              onClick={() => handleSetCover(photo)}
                              className={`min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs rounded-lg transition-colors ${
                                isCover
                                  ? 'text-[#8F7349] font-medium cursor-default'
                                  : 'text-[#77736D] hover:text-[#171717] hover:bg-[#F7F5F0]'
                              }`}
                            >
                              <Star className={`w-3.5 h-3.5 ${isCover ? 'fill-[#B69A70] text-[#B69A70]' : ''}`} />
                              <span>
                                {settingCoverId === photo.id
                                  ? 'Salvando...'
                                  : isCover
                                    ? 'Capa atual'
                                    : 'Definir capa'}
                              </span>
                            </button>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPhotoId(photo.id);
                                  setEditingCaption(photo.caption);
                                  setEditingDate(photo.takenAt);
                                }}
                                aria-label="Editar legenda"
                                className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs text-[#77736D] hover:text-[#171717] hover:bg-[#F7F5F0] rounded-lg"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Legenda</span>
                              </button>

                              {confirmDeletePhotoId === photo.id ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleDeletePhoto(photo)}
                                    className="min-h-[36px] px-2.5 text-xs font-medium text-white bg-[#DC2626] rounded-lg hover:bg-[#B91C1C]"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeletePhotoId(null)}
                                    className="min-h-[36px] px-2 text-xs text-[#77736D] hover:text-[#171717]"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeletePhotoId(photo.id)}
                                  aria-label="Excluir fotografia"
                                  className="min-h-[36px] px-2 inline-flex items-center text-xs text-[#77736D] hover:text-[#DC2626] hover:bg-[#FEF2F2] rounded-lg"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: UPDATES */}
      {activeTab === 'updates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handlePostUpdate}
            className="lg:col-span-5 bg-white border border-[#E8E0D3] rounded-2xl p-6 space-y-4 self-start shadow-[0_1px_3px_rgba(23,23,23,0.03)]"
          >
            <div>
              <h2 className="text-base font-semibold text-[#171717]">Registrar atualização</h2>
              <p className="text-xs text-[#77736D] mt-0.5">
                Registre marcos da obra para manter o histórico e compartilhar com o cliente.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#77736D] mb-1">
                Descrição da atualização *
              </label>
              <textarea
                rows={4}
                required
                maxLength={FIELD_LIMITS.updateTextMax}
                value={updateText}
                onChange={(e) => setUpdateText(e.target.value)}
                placeholder="Ex.: Projeto estrutural aprovado. Iniciando próxima etapa."
                className="w-full p-3.5 text-sm bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717] resize-y"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#77736D] mb-1">Data</label>
              <input
                type="date"
                required
                value={updateDate}
                onChange={(e) => setUpdateDate(e.target.value)}
                className="w-full h-11 px-3 text-sm font-mono tabular-nums bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl focus:outline-none focus:border-[#171717]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#77736D] mb-1">
                Fotografia opcional
              </label>
              <input
                ref={updateFileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setUpdateFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-[#77736D] file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border file:border-[#E8E0D3] file:bg-[#F7F5F0] file:text-xs file:font-medium file:text-[#171717] hover:file:bg-[#E8E0D3]"
              />
            </div>

            <button
              type="submit"
              disabled={postingUpdate}
              className="w-full h-11 px-4 bg-[#171717] text-white text-sm font-medium rounded-xl hover:bg-[#292929] disabled:opacity-50 transition-colors"
            >
              {postingUpdate ? 'Publicando...' : 'Publicar atualização'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E8E0D3] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(23,23,23,0.03)]">
            <div className="px-6 py-4 border-b border-[#E8E0D3]">
              <h2 className="text-base font-semibold text-[#171717]">Histórico de atualizações</h2>
            </div>

            {updates.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-[#171717] mb-1">
                  Nenhuma atualização registrada
                </p>
                <p className="text-xs text-[#77736D]">
                  As notas publicadas ao lado aparecerão aqui em ordem cronológica.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#F7F5F0]">
                {updates.map((item) => (
                  <article key={item.id} className="p-6 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono tabular-nums text-[#77736D]">
                        {formatDateBr(item.date)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteUpdate(item.id)}
                        aria-label="Excluir atualização"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#77736D] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-sm text-[#171717] leading-relaxed whitespace-pre-line">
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
                        className="block w-full sm:max-w-xs aspect-16/10 rounded-xl overflow-hidden border border-[#E8E0D3] bg-[#F7F5F0]"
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
          </div>
        </div>
      )}

      {/* TAB: CLIENT SHARE */}
      {activeTab === 'share' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E8E0D3] rounded-2xl p-6 space-y-6 shadow-[0_1px_3px_rgba(23,23,23,0.03)]">
            <div>
              <h2 className="text-lg font-semibold text-[#171717]">
                Link exclusivo para o cliente
              </h2>
              <p className="text-sm text-[#77736D] mt-1 leading-relaxed">
                Compartilhe o andamento do projeto sem exigir que o cliente crie uma conta. Você pode ativar ou revogar o acesso a qualquer momento.
              </p>
            </div>

            {!project.shareToken ? (
              <div className="p-6 rounded-xl bg-[#F7F5F0] border border-[#E8E0D3] text-center space-y-4">
                <div className="w-11 h-11 rounded-xl bg-white border border-[#E8E0D3] flex items-center justify-center mx-auto">
                  <Link2 className="w-5 h-5 text-[#B69A70]" />
                </div>
                <div>
                  <p className="text-sm font-medium text-[#171717]">
                    Nenhum link gerado para este projeto
                  </p>
                  <p className="text-xs text-[#77736D] mt-1">
                    Gere uma URL exclusiva com identificador criptográfico não previsível.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={shareBusy}
                  onClick={handleGenerateOrEnableShare}
                  className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-[#171717] text-white text-sm font-medium rounded-xl hover:bg-[#292929] disabled:opacity-50 transition-colors"
                >
                  <Share2 className="w-4 h-4 text-[#B69A70]" />
                  <span>{shareBusy ? 'Gerando...' : 'Gerar link de compartilhamento'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#F7F5F0] border border-[#E8E0D3]">
                  <div>
                    <p className="text-xs font-medium text-[#77736D]">Estado do link</p>
                    <p className="text-sm font-semibold text-[#171717] mt-0.5">
                      {project.shareEnabled ? 'Ativo — acessível ao cliente' : 'Desativado — acesso bloqueado'}
                    </p>
                  </div>

                  {project.shareEnabled ? (
                    <button
                      type="button"
                      disabled={shareBusy}
                      onClick={handleDisableShare}
                      className="px-4 py-2 min-h-[40px] text-xs font-medium text-[#991B1B] bg-white border border-[#FECACA] rounded-xl hover:bg-[#FEF2F2] disabled:opacity-50 transition-colors"
                    >
                      {shareBusy ? 'Aguarde...' : 'Desativar link'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={shareBusy}
                      onClick={handleGenerateOrEnableShare}
                      className="px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-[#171717] rounded-xl hover:bg-[#292929] disabled:opacity-50 transition-colors"
                    >
                      {shareBusy ? 'Aguarde...' : 'Ativar link'}
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#77736D] mb-1.5">
                    URL exclusiva de acompanhamento
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      readOnly
                      value={shareUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="flex-1 h-11 px-3.5 text-xs font-mono bg-[#F7F5F0] border border-[#E8E0D3] rounded-xl text-[#171717]"
                    />
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="h-11 px-4 inline-flex items-center justify-center gap-2 bg-[#171717] text-white text-xs font-medium rounded-xl hover:bg-[#292929] transition-colors shrink-0"
                    >
                      {copiedLink ? <Check className="w-4 h-4 text-[#B69A70]" /> : <Copy className="w-4 h-4 text-[#B69A70]" />}
                      <span>{copiedLink ? 'Copiado' : 'Copiar link'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <a
                    href={buildWhatsAppShareUrl(project.name, shareUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-medium rounded-xl border transition-colors ${
                      project.shareEnabled
                        ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534] hover:bg-[#DCFCE7]'
                        : 'bg-[#F7F5F0] border-[#E8E0D3] text-[#77736D] pointer-events-none opacity-60'
                    }`}
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Compartilhar pelo WhatsApp</span>
                  </a>

                  {project.shareEnabled && (
                    <button
                      type="button"
                      onClick={() => onOpenSharePreview(project.shareToken)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-medium text-[#171717] bg-white border border-[#E8E0D3] rounded-xl hover:border-[#B69A70] transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>Visualizar como cliente</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={shareBusy}
                    onClick={handleRegenerateShare}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-medium text-[#77736D] bg-white border border-[#E8E0D3] rounded-xl hover:text-[#171717] hover:border-[#B69A70] disabled:opacity-50 transition-colors"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Gerar novo link (revogar atual)</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E8E0D3] rounded-2xl p-6 space-y-4 self-start shadow-[0_1px_3px_rgba(23,23,23,0.03)]">
            <div className="flex items-center gap-2.5 text-[#171717]">
              <ShieldCheck className="w-5 h-5 text-[#B69A70] shrink-0" />
              <h3 className="text-sm font-semibold">Privacidade e segurança do link</h3>
            </div>
            <div className="space-y-3 text-xs text-[#77736D] leading-relaxed">
              <p>
                <strong className="text-[#171717]">Exibido ao cliente:</strong> Nome do projeto, nome do escritório, tipo, status atual, descrição, atualizações cronológicas e galeria de fotografias.
              </p>
              <p>
                <strong className="text-[#171717]">Protegido e oculto:</strong> Telefone e contato do cliente, endereço exato da obra, prazos internos e dados pessoais da sua conta nunca são incluídos no link público.
              </p>
            </div>
          </div>
        </div>
      )}

      <LightboxModal
        photos={lightboxPhotos}
        currentIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onNavigate={setLightboxIndex}
      />
    </div>
  );
}
