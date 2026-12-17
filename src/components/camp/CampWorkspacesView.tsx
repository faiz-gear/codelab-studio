import type { CourseSummary, Locale, RecentWorkspace } from "../../core/contracts";
import { formatRelativeTime, interpolate, type Messages } from "../../i18n";
import { ChevronRightIcon, FolderIcon } from "../Icons";
import { LanguageMark } from "../studio/StudioMarks";
import { resolveRecentTitle } from "./campModel";

export interface CampWorkspacesViewProps {
  messages: Messages;
  locale: Locale;
  recents: readonly RecentWorkspace[];
  builtinCourses: readonly CourseSummary[];
  importedCourses: readonly CourseSummary[];
  onOpenRecentWorkspace: (workspacePath: string) => void;
}

export function CampWorkspacesView({
  messages,
  locale,
  recents,
  builtinCourses,
  importedCourses,
  onOpenRecentWorkspace,
}: CampWorkspacesViewProps) {
  const t = messages.camp.workspaces;

  return (
    <section className="camp-list camp-workspaces">
      <header className="camp-list-head">
        <h2>
          {t.heading}
          <span className="camp-list-count mono">{recents.length}</span>
        </h2>
      </header>

      <div className="camp-workspace-rows" data-testid="recent-workspace-list">
        {recents.length === 0 ? (
          <div className="camp-empty-panel">
            <p className="camp-empty-title">{t.emptyTitle}</p>
            <p className="camp-empty-hint">{t.emptyHint}</p>
          </div>
        ) : (
          recents.map((item) => {
            const title = resolveRecentTitle(item, builtinCourses, importedCourses);
            return (
              <button
                key={item.workspacePath}
                type="button"
                className="camp-row camp-workspace-row"
                onClick={() => onOpenRecentWorkspace(item.workspacePath)}
              >
                <span className="camp-ws-icon" aria-hidden="true">
                  {item.language ? (
                    <LanguageMark language={item.language} size="md" />
                  ) : (
                    <span className="camp-ws-folder">
                      <FolderIcon size={20} />
                    </span>
                  )}
                </span>
                <span className="camp-title">
                  <strong>{title}</strong>
                  <span className="camp-desc mono" title={item.workspacePath}>
                    {item.workspacePath}
                  </span>
                </span>
                <span className="camp-ws-meta">
                  <span className="mono">
                    {interpolate(t.progressCount, {
                      completed: item.completedExercises,
                      total: item.totalExercises,
                    })}
                  </span>
                  <small>{formatRelativeTime(item.lastOpenedAt, locale)}</small>
                </span>
                <ChevronRightIcon size={17} />
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
