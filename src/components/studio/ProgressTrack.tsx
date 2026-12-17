export interface ProgressTrackSegment {
  id: string;
  label: string;
  completed: boolean;
  current?: boolean;
}

export interface ProgressTrackProps {
  segments: readonly ProgressTrackSegment[];
  completedCount: number;
  totalCount: number;
  ariaLabel: string;
  onSelectSegment: (id: string, index: number) => void;
}

export function ProgressTrack({
  segments,
  completedCount,
  totalCount,
  ariaLabel,
  onSelectSegment,
}: ProgressTrackProps) {
  if (totalCount <= 0 || segments.length === 0) return null;

  return (
    <div className="lab-track" role="group" aria-label={ariaLabel}>
      <div className="lab-track-bars">
        {segments.map((segment, index) => (
          <button
            key={segment.id}
            type="button"
            className="lab-track-segment"
            aria-label={segment.label}
            title={segment.label}
            data-filled={segment.completed ? "true" : "false"}
            data-current={segment.current ? "true" : undefined}
            onClick={() => onSelectSegment(segment.id, index)}
          />
        ))}
      </div>
      <span className="lab-track-count">
        {completedCount} / {totalCount}
      </span>
    </div>
  );
}
