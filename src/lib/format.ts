import type { ProjectStatus } from '../types';

export function todayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDateBr(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return 'Não definida';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

export function getDeadlineState(
  dueDate: string,
  completed: boolean,
): { label: string; tone: 'completed' | 'overdue' | 'soon' | 'normal' } {
  if (completed) {
    return { label: 'Concluído', tone: 'completed' };
  }
  const today = todayIsoDate();
  if (dueDate < today) {
    return { label: 'Atrasado', tone: 'overdue' };
  }
  const diffMs = new Date(`${dueDate}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) {
    return { label: 'Vence hoje', tone: 'soon' };
  }
  if (diffDays <= 5) {
    return { label: `Em ${diffDays}d`, tone: 'soon' };
  }
  return { label: 'No prazo', tone: 'normal' };
}

export function getStatusAccent(status: ProjectStatus): {
  textColor: string;
  markerColor: string;
} {
  switch (status) {
    case 'Planejamento':
      return { textColor: 'text-[#77736D]', markerColor: 'bg-[#77736D]' };
    case 'Em andamento':
      return { textColor: 'text-[#171717]', markerColor: 'bg-[#16A34A]' };
    case 'Aguardando aprovação':
      return { textColor: 'text-[#8F7349]', markerColor: 'bg-[#B69A70]' };
    case 'Concluído':
      return { textColor: 'text-[#166534]', markerColor: 'bg-[#15803D]' };
    case 'Pausado':
      return { textColor: 'text-[#77736D]', markerColor: 'bg-[#DC2626]' };
  }
}

export function buildWhatsAppShareUrl(projectName: string, shareUrl: string): string {
  const message = `Olá! Acompanhe as atualizações e fotografias do projeto "${projectName}" pelo link exclusivo do ARQFLOW:\n${shareUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
