import type { ReflectionLog } from '../types/api';

interface Props {
  log: ReflectionLog;
  onClick: () => void;
}

export default function ExperienceCard({ log, onClick }: Props) {
  const text = log.experience || '';
  // Show first ~120 characters as preview
  const preview = text.length > 120 ? text.slice(0, 120) + '...' : text;

  return (
    <div
      data-testid={`experience-card-${log.id}`}
      onClick={onClick}
      className="bg-stone-100 rounded p-3 cursor-pointer hover:bg-stone-200 transition-colors text-sm text-stone-700"
    >
      <p className="line-clamp-4 whitespace-pre-wrap">{preview}</p>
      <time className="text-xs text-stone-400 mt-1 block">
        {new Date(log.created_at).toLocaleDateString('zh-CN')}
      </time>
    </div>
  );
}
