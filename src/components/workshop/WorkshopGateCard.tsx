import { courseSourceLocation, type LoadedCourse } from "../../core/contracts";
import type { Messages } from "../../i18n";
import { ArcButton } from "../arc/ArcButton";
import { FolderIcon, ShieldAlertIcon } from "../Icons";

export interface WorkshopGateCardProps {
  course: LoadedCourse;
  recentWorkspacePath: string | null;
  switching: boolean;
  messages: Messages;
  onChooseWorkspace: () => void;
  onResumeWorkspace: () => void;
  onRequestTrust: () => void;
  onRevokeTrust?: () => void;
  onReturnToDraft?: () => void;
}

export function WorkshopGateCard({
  course,
  recentWorkspacePath,
  switching,
  messages,
  onChooseWorkspace,
  onResumeWorkspace,
  onRequestTrust,
  onRevokeTrust,
  onReturnToDraft,
}: WorkshopGateCardProps) {
  const t = messages.workbench;
  const w = messages.workspace;
  const tw = messages.workshop;

  const sourceBadge =
    course.source.kind === "builtin"
      ? t.builtinBadge
      : course.source.kind === "gitPack"
        ? messages.coursePack.gitBadge
        : course.source.kind === "localPack"
          ? t.localPackBadge
          : t.localMarkdownBadge;

  const sourceLocation = courseSourceLocation(course.source);

  return (
    <section
      className="workshop-gate-shell"
      aria-label={tw.gateAriaLabel}
      data-testid="workshop-gate-card"
    >
      <div className="workshop-gate-bar">
        <div className="workshop-gate-badges">
          <span className="badge badge--neutral">{sourceBadge}</span>
          {!course.trusted && (
            <span className="badge badge--warning">{t.readOnlyPreviewBadge}</span>
          )}
        </div>
        {course.trusted && !course.isBuiltin && onRevokeTrust && (
          <ArcButton
            type="button"
            className="btn btn--ghost btn--xs"
            disabled={switching}
            onClick={onRevokeTrust}
          >
            {w.revokeTrust}
          </ArcButton>
        )}
      </div>

      <div className="workshop-gate-body">
        <div className="workshop-gate-card">
          <div className="workshop-gate-icon" aria-hidden="true">
            {course.trusted ? <FolderIcon size={24} /> : <ShieldAlertIcon size={24} />}
          </div>
          <h3>{course.trusted ? w.choose : course.title}</h3>
          <p className="workshop-gate-lead">
            {course.trusted ? w.chooseHint : w.previewHint}
          </p>
          {!course.trusted && (
            <code className="mono workshop-gate-source" title={sourceLocation}>
              {sourceLocation}
            </code>
          )}
          <p className="workshop-gate-note">{tw.gateReadOnlyHint}</p>

          <div className="workshop-gate-actions">
            {course.trusted ? (
              <>
                {recentWorkspacePath && (
                  <ArcButton
                    type="button"
                    className="btn btn--primary btn--sm"
                    disabled={switching}
                    onClick={onResumeWorkspace}
                  >
                    {w.resume}
                  </ArcButton>
                )}
                <ArcButton
                  type="button"
                  className={
                    recentWorkspacePath
                      ? "btn btn--secondary btn--sm"
                      : "btn btn--primary btn--sm"
                  }
                  disabled={switching}
                  onClick={onChooseWorkspace}
                >
                  {w.choose}
                </ArcButton>
              </>
            ) : (
              <ArcButton
                type="button"
                className="btn btn--primary btn--sm"
                disabled={switching}
                onClick={onRequestTrust}
              >
                {w.trust}
              </ArcButton>
            )}
            {onReturnToDraft && (
              <ArcButton
                type="button"
                className="btn btn--secondary btn--sm"
                disabled={switching}
                onClick={onReturnToDraft}
              >
                {messages.coursePack.returnDraft}
              </ArcButton>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
