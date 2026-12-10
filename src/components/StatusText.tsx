import { getStatusAccent } from '../lib/format';
import type { ProjectStatus } from '../types';

export function StatusText({ status }: { status: ProjectStatus }) {
  const { textColor, markerColor } = getStatusAccent(status);

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${textColor}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${markerColor}`} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
