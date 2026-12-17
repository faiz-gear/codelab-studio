import { interpolate, type Messages } from "../../i18n";
import { ChevronRightIcon, PlayIcon } from "../Icons";
import { Landscape } from "../studio/Landscape";
import { ProgressTrack, type ProgressTrackSegment } from "../studio/ProgressTrack";
import { resolveHeroTargetExercise, type HeroCourseSelection } from "./campModel";

export interface CampHeroCardProps {
  hero: HeroCourseSelection;
  dark: boolean;
  messages: Messages;
  onPrimaryAction: () => void;
  onSelectExerciseIndex: (exerciseIndex: number) => void;
  onOpenChapters: () => void;
}

export function CampHeroCard({
  hero,
  dark,
  messages,
  onPrimaryAction,
  onSelectExerciseIndex,
  onOpenChapters,
}: CampHeroCardProps) {
  const t = messages.camp.hero;
  const completed = hero.recent?.completedExercises ?? 0;
  const total = hero.recent?.totalExercises ?? hero.course.totalExercises;
  const hasProgress = Boolean(hero.recent);
  const allDone = total > 0 && completed >= total;

  const ctaLabel = allDone
    ? t.ctaReview
    : hasProgress
      ? t.ctaContinue
      : t.ctaStart;

  const { nextExercise, currentSegmentIndex } = resolveHeroTargetExercise(
    hero.recent?.lastChapterId,
    completed,
    total
  );

  const hintText =
    total <= 0
      ? hero.course.description
      : allDone
        ? interpolate(t.allCompletedHint, { total })
        : hasProgress
          ? interpolate(t.nextExerciseHint, {
              completed,
              total,
              next: nextExercise,
            })
          : interpolate(t.readyToStartHint, { total });

  const segments: ProgressTrackSegment[] = Array.from(
    { length: Math.max(0, total) },
    (_, index) => ({
      id: `${hero.course.courseId}-ex-${index}`,
      label: interpolate(t.segmentLabel, { index: index + 1 }),
      completed: index < completed,
      current: !allDone && index === currentSegmentIndex,
    })
  );

  return (
    <section
      className="camp-resume"
      aria-label={t.ariaLabel}
      data-testid="camp-hero-card"
    >
      <Landscape dark={dark} />
      <div className="camp-details">
        <h2>{hero.course.title}</h2>
        {hintText ? <p className="camp-hero-hint">{hintText}</p> : null}

        <ProgressTrack
          segments={segments}
          completedCount={completed}
          totalCount={total}
          ariaLabel={t.progressAriaLabel}
          onSelectSegment={(_, index) => onSelectExerciseIndex(index)}
        />

        <div className="camp-hero-actions">
          <button
            type="button"
            className="lab-button primary"
            onClick={onPrimaryAction}
          >
            <PlayIcon size={15} />
            <span>{ctaLabel}</span>
          </button>
          <button
            type="button"
            className="lab-button ghost"
            onClick={onOpenChapters}
          >
            <span>{t.chaptersTrigger}</span>
            <ChevronRightIcon size={15} />
          </button>
        </div>
      </div>
    </section>
  );
}
