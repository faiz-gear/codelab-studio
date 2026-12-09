import { ArcButton } from "./arc/ArcButton";
import { ArcSegmentedControl } from "./arc/ArcSegmentedControl";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  COURSE_LANGUAGES,
  type AppCommand,
  type CourseLanguage,
  type LocalPathPickKind,
  type OpenCourseRequest,
} from "../core/contracts";
import type { Messages } from "../i18n";
import { CloseIcon, FolderDownIcon, FolderIcon } from "./Icons";
import { useDialogFocusTrap } from "./useDialogFocusTrap";

export type ImportMode = "localMarkdown" | "localPack" | "gitPack" | "author";
export type AuthorAction = "create" | "open";
export type DraftOpenCommand = Extract<
  AppCommand,
  { type: "createCourseDraft" | "openCourseDraft" }
>;

type FieldError = {
  field: "title" | "path";
  message: string;
};

const EMPTY_PATHS: Record<ImportMode, string> = {
  localMarkdown: "",
  localPack: "",
  gitPack: "",
  author: "",
};

export interface ImportCourseModalProps {
  initialMode: ImportMode;
  messages: Messages;
  errorText: string | null;
  submitting: boolean;
  onClose: () => void;
  onBrowsePath: (kind: LocalPathPickKind) => Promise<string | null>;
  onSubmit: (request: OpenCourseRequest) => Promise<void>;
  onOpenDraft: (command: DraftOpenCommand) => Promise<void>;
  onClearError: () => void;
}

export function ImportCourseModal({
  initialMode,
  messages,
  errorText,
  submitting,
  onClose,
  onBrowsePath,
  onSubmit,
  onOpenDraft,
  onClearError,
}: ImportCourseModalProps) {
  const [mode, setMode] = useState<ImportMode>(initialMode);
  const [authorAction, setAuthorAction] = useState<AuthorAction>("create");
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState<CourseLanguage>("Go");
  const [referenceSolution, setReferenceSolution] = useState(false);
  const [pathsByMode, setPathsByMode] =
    useState<Record<ImportMode, string>>(EMPTY_PATHS);
  const [fieldError, setFieldError] = useState<FieldError | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const inputId = useId();
  const courseNameId = useId();
  const hintId = useId();
  const errorId = useId();
  const titleId = useId();

  useDialogFocusTrap(dialogRef, true);

  const handleClose = useCallback(() => {
    if (!submitting) onClose();
  }, [onClose, submitting]);

  // Focus the first visible input on dialog open (Course name in Author create, else path/URL).
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (initialMode === "author") {
        titleInputRef.current?.focus();
      } else {
        inputRef.current?.focus();
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [initialMode]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleClose]);

  const t = messages.importModal;
  const p = messages.coursePack;
  const git = mode === "gitPack";
  const author = mode === "author";
  const authorCreate = author && authorAction === "create";
  const authorOpen = author && authorAction === "open";
  const markdown = mode === "localMarkdown";
  const pathValue = pathsByMode[mode];
  const activeError = fieldError?.message ?? errorText;
  const titleInvalid = fieldError?.field === "title";
  const pathInvalid =
    fieldError?.field === "path" || (!fieldError && Boolean(errorText));

  const modeOptions: readonly { value: ImportMode; label: string }[] = [
    { value: "localMarkdown", label: t.modeMarkdown },
    { value: "localPack", label: t.modePack },
    { value: "gitPack", label: p.gitMode },
    { value: "author", label: p.authorMode },
  ];

  const authorActionOptions: readonly { value: AuthorAction; label: string }[] = [
    { value: "create", label: p.authorActionCreate },
    { value: "open", label: p.authorActionOpen },
  ];

  const updateCurrentPath = (nextValue: string) => {
    setPathsByMode((current) => ({ ...current, [mode]: nextValue }));
  };

  const handleModeChange = (nextMode: ImportMode) => {
    setMode(nextMode);
    setFieldError(null);
    onClearError();
  };

  const handleAuthorActionChange = (nextAction: AuthorAction) => {
    setAuthorAction(nextAction);
    setFieldError(null);
    onClearError();
  };

  const handleBrowse = async () => {
    setFieldError(null);
    onClearError();
    const pickKind: LocalPathPickKind =
      mode === "localMarkdown" ? "markdownFile" : "coursePackDir";
    const picked = await onBrowsePath(pickKind);
    if (picked) {
      updateCurrentPath(picked);
    }
  };

  async function handleFormSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;

    if (authorCreate) {
      const trimmedTitle = title.trim();
      if (!trimmedTitle) {
        setFieldError({ field: "title", message: p.courseNameRequired });
        titleInputRef.current?.focus();
        return;
      }
    }

    const path = pathValue.trim();
    if (!path) {
      setFieldError({
        field: "path",
        message: git ? p.gitUrlRequired : t.pathRequired,
      });
      inputRef.current?.focus();
      return;
    }

    setFieldError(null);
    if (mode === "author") {
      if (authorAction === "create") {
        await onOpenDraft({
          type: "createCourseDraft",
          payload: { path, title: title.trim(), language, referenceSolution },
        });
      } else {
        await onOpenDraft({ type: "openCourseDraft", payload: { path } });
      }
    } else if (mode === "gitPack") {
      await onSubmit({ kind: "gitPack", url: path });
    } else {
      await onSubmit({ kind: mode, path });
    }
  }

  const submitLabel = submitting
    ? git
      ? p.gitLoading
      : t.submitting
    : authorCreate
      ? p.createDraft
      : authorOpen
        ? p.openDraft
        : git
          ? t.submitGit
          : markdown
            ? t.submitMarkdown
            : t.submitPack;

  return (
    <div
      className="modal-scrim"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="modal-head">
          <div className="modal-title-group">
            <h2 id={titleId}>{t.title}</h2>
            <p className="modal-sub">{t.subtitle}</p>
          </div>
          <ArcButton
            type="button"
            className="btn btn--ghost btn--icon btn--xs"
            aria-label={t.close}
            disabled={submitting}
            onClick={handleClose}
          >
            <CloseIcon />
          </ArcButton>
        </div>

        <form noValidate onSubmit={(event) => void handleFormSubmit(event)}>
          <div className="modal-body">
            <ArcSegmentedControl
              className="import-mode-segmented"
              options={modeOptions}
              value={mode}
              label={t.modeGroupLabel}
              fullWidth
              mobileGrid
              disabled={submitting}
              onValueChange={handleModeChange}
            />

            {author && (
              <ArcSegmentedControl
                className="author-action-segmented"
                options={authorActionOptions}
                value={authorAction}
                label={p.authorActionLabel}
                fullWidth
                disabled={submitting}
                onValueChange={handleAuthorActionChange}
              />
            )}

            {authorCreate && (
              <div className="author-meta-grid">
                <div className="field">
                  <label htmlFor={courseNameId}>{p.courseName}</label>
                  <input
                    ref={titleInputRef}
                    id={courseNameId}
                    type="text"
                    className="text-input"
                    value={title}
                    disabled={submitting}
                    placeholder={p.courseNamePlaceholder}
                    aria-invalid={titleInvalid}
                    aria-describedby={titleInvalid ? errorId : undefined}
                    onChange={(event) => {
                      setTitle(event.target.value);
                      if (fieldError?.field === "title") setFieldError(null);
                      if (errorText) onClearError();
                    }}
                  />
                </div>
                <label className="field">
                  <span>{p.language}</span>
                  <select
                    className="text-input"
                    value={language}
                    disabled={submitting}
                    onChange={(event) =>
                      setLanguage(event.target.value as CourseLanguage)
                    }
                  >
                    {COURSE_LANGUAGES.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            <div className="field">
              <label htmlFor={inputId}>
                {git
                  ? p.gitUrl
                  : author
                    ? p.draftDirectory
                    : markdown
                      ? t.pathLabelMarkdown
                      : t.pathLabelPack}
              </label>
              <div className="field-row">
                <input
                  ref={inputRef}
                  id={inputId}
                  type="text"
                  className="text-input mono"
                  value={pathValue}
                  disabled={submitting}
                  aria-invalid={pathInvalid}
                  aria-describedby={pathInvalid ? `${hintId} ${errorId}` : hintId}
                  placeholder={
                    git
                      ? "https://example.org/team/course.git"
                      : markdown
                        ? t.pathPlaceholderMarkdown
                        : t.pathPlaceholderPack
                  }
                  onChange={(event) => {
                    updateCurrentPath(event.target.value);
                    if (fieldError?.field === "path") setFieldError(null);
                    if (errorText) onClearError();
                  }}
                />
                {!git && (
                  <ArcButton
                    type="button"
                    className="btn btn--secondary btn--md"
                    disabled={submitting}
                    onClick={() => void handleBrowse()}
                  >
                    {markdown ? <FolderDownIcon /> : <FolderIcon />}
                    <span>{markdown ? t.browseFile : t.browseDir}</span>
                  </ArcButton>
                )}
              </div>
              <p id={hintId} className="field-hint">
                {git
                  ? p.gitHint
                  : authorOpen
                    ? p.draftOpenHint
                    : authorCreate
                      ? p.draftHint
                      : markdown
                        ? t.hintMarkdown
                        : t.hintPack}
              </p>
            </div>

            {authorCreate && (
              <label className="draft-checkbox">
                <input
                  type="checkbox"
                  checked={referenceSolution}
                  disabled={submitting}
                  onChange={(event) => setReferenceSolution(event.target.checked)}
                />
                {p.referenceSolution}
              </label>
            )}

            {activeError ? (
              <div
                id={errorId}
                className="inline-alert inline-alert--danger"
                role="alert"
              >
                {activeError}
              </div>
            ) : null}
          </div>

          <div className="modal-foot">
            <ArcButton
              type="button"
              className="btn btn--secondary btn--pill"
              onClick={handleClose}
              disabled={submitting}
            >
              {t.cancel}
            </ArcButton>
            <ArcButton
              type="submit"
              className="btn btn--primary btn--pill"
              disabled={submitting}
            >
              {submitLabel}
            </ArcButton>
          </div>
        </form>
      </div>
    </div>
  );
}
