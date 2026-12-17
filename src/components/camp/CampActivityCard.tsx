import { useMemo, useState } from "react";
import type { LearningActivitySummary } from "../../core/contracts";
import { interpolate, type Messages } from "../../i18n";
import { StudioGlyph } from "../studio/StudioMarks";
import { buildHeatmapCells } from "./campModel";

export interface CampActivityCardProps {
  activity: LearningActivitySummary;
  messages: Messages;
}

export function CampActivityCard({ activity, messages }: CampActivityCardProps) {
  const [activeDetail, setActiveDetail] = useState("");
  const t = messages.camp.activity;
  const cells = useMemo(() => buildHeatmapCells(activity), [activity]);
  const hasActivity = activity.totalCompleted > 0;

  return (
    <section
      className="camp-activity"
      aria-label={t.heading}
      data-testid="camp-activity-card"
    >
      <header className="camp-activity-head">
        <h2>{t.heading}</h2>
      </header>

      <div className="activity-sheet">
        <div className="activity-counts">
          <div className="activity-stat activity-stat--streak">
            <span className="activity-stat-label">
              <StudioGlyph name="flame" size={16} />
              <span>{t.streakLabel}</span>
            </span>
            <div className="activity-stat-value">
              <strong className="mono" data-testid="activity-streak-count">
                {activity.currentStreakDays}
              </strong>
              <span>{t.streakUnit}</span>
            </div>
          </div>

          <div className="activity-stat activity-stat--total">
            <span className="activity-stat-label">
              <StudioGlyph name="award" size={16} />
              <span>{t.totalLabel}</span>
            </span>
            <div className="activity-stat-value">
              <strong className="mono" data-testid="activity-total-count">
                {activity.totalCompleted}
              </strong>
              <span>{t.totalUnit}</span>
            </div>
          </div>
        </div>

        {!hasActivity ? (
          <div className="activity-empty" data-testid="activity-empty-state">
            <p className="activity-empty-title">{t.emptyTitle}</p>
            <p className="activity-empty-hint">{t.emptyHint}</p>
          </div>
        ) : (
          <>
            <div
              className="activity-grid"
              role="group"
              aria-label={t.heatmapAriaLabel}
              data-testid="activity-heatmap"
              onMouseLeave={() => setActiveDetail("")}
            >
              {cells.map((cell) => {
                const label = interpolate(t.dayTooltip, {
                  month: cell.month,
                  day: cell.day,
                  count: cell.completedCount,
                });
                return (
                  <div key={cell.date} className="activity-cell-wrap">
                    {cell.showMonthLabel ? (
                      <span className="activity-month-label" aria-hidden="true">
                        {interpolate(t.monthLabel, { month: cell.month })}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      className="activity-cell"
                      data-date={cell.date}
                      data-heat={cell.heat}
                      aria-label={label}
                      title={label}
                      onMouseEnter={() => setActiveDetail(label)}
                      onFocus={() => setActiveDetail(label)}
                      onBlur={() => setActiveDetail("")}
                    />
                  </div>
                );
              })}
            </div>

            <footer className="activity-foot">
              <span className="activity-detail" data-testid="activity-detail">
                {activeDetail || t.hoverHint}
              </span>
              <span className="activity-legend" aria-hidden="true">
                <span>{t.legendLow}</span>
                {[0, 1, 2, 3, 4].map((level) => (
                  <i key={level} data-heat={level} />
                ))}
                <span>{t.legendHigh}</span>
              </span>
            </footer>
          </>
        )}
      </div>
    </section>
  );
}
