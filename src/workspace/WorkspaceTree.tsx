import { ArcButton } from "../components/arc/ArcButton";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDownIcon, ChevronRightIcon, FileCodeIcon, FolderIcon } from "../components/Icons";
import type { Locale, WorkspaceEntry } from "../core/contracts";
import { formatDomainError, type Messages } from "../i18n";
import { domainError, type WorkspaceEditorSession } from "./editorSession";

export interface TreeProps {
  session: WorkspaceEditorSession;
  version: number;
  activePath: string | null;
  locateSignal?: number;
  onFile: (path: string) => void;
  messages: Messages["workspace"];
  locale: Locale;
}

function collectAncestorDirs(filePath: string | null): Set<string> {
  const dirs = new Set<string>();
  if (!filePath) return dirs;
  const parts = filePath.split("/");
  for (let i = 1; i < parts.length; i += 1) {
    dirs.add(parts.slice(0, i).join("/"));
  }
  return dirs;
}

export function WorkspaceTree(props: TreeProps) {
  const ancestorDirs = useMemo(
    () => (props.locateSignal ? collectAncestorDirs(props.activePath) : new Set<string>()),
    [props.activePath, props.locateSignal]
  );

  return (
    <nav className="workspace-tree" aria-label={props.messages.files}>
      <Branch {...props} path="" ancestorDirs={ancestorDirs} />
    </nav>
  );
}

function Branch({
  path,
  ancestorDirs,
  ...props
}: TreeProps & { path: string; ancestorDirs: ReadonlySet<string> }) {
  const { session, version, messages, locale, activePath, locateSignal, onFile } = props;
  const [entries, setEntries] = useState<WorkspaceEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const activeRowRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    let current = true;
    void session.list(path).then(
      (files) => {
        if (!current) return;
        setEntries(files);
        setError(null);
      },
      (err: unknown) => {
        if (current) setError(formatDomainError(domainError(err), locale));
      }
    );
    return () => {
      current = false;
    };
  }, [session, path, version, locale]);

  useEffect(() => {
    if (!locateSignal || !activePath) return;
    const node = activeRowRef.current;
    if (node && typeof node.scrollIntoView === "function") {
      node.scrollIntoView({ block: "nearest" });
    }
  }, [activePath, entries, locateSignal]);

  if (error) return <p role="alert" className="workspace-tree-status">{error}</p>;
  if (!entries) return <p role="status" className="workspace-tree-status">{messages.loading}</p>;
  if (!entries.length) return <p className="workspace-tree-status">{messages.emptyFolder}</p>;

  return (
    <ul className="workspace-tree-list">
      {entries.map((entry) =>
        entry.kind === "directory" ? (
          <Directory key={entry.path} {...props} ancestorDirs={ancestorDirs} entry={entry} />
        ) : (
          <li key={entry.path}>
            <ArcButton
              ref={activePath === entry.path ? activeRowRef : undefined}
              className="workspace-tree-row mono"
              type="button"
              title={entry.path}
              aria-current={activePath === entry.path ? "true" : undefined}
              onClick={() => onFile(entry.path)}
            >
              <FileCodeIcon size={14} />
              <span>{entry.name}</span>
            </ArcButton>
          </li>
        )
      )}
    </ul>
  );
}

function Directory({
  entry,
  ancestorDirs,
  ...props
}: TreeProps & { entry: WorkspaceEntry; ancestorDirs: ReadonlySet<string> }) {
  const shouldForceExpand = Boolean(props.locateSignal && ancestorDirs.has(entry.path));
  const [expanded, setExpanded] = useState(shouldForceExpand);
  const [lastLocateSignal, setLastLocateSignal] = useState(props.locateSignal ?? 0);

  if ((props.locateSignal ?? 0) !== lastLocateSignal) {
    setLastLocateSignal(props.locateSignal ?? 0);
    if (ancestorDirs.has(entry.path)) {
      setExpanded(true);
    }
  }

  return (
    <li>
      <ArcButton
        className="workspace-tree-row mono"
        type="button"
        title={entry.path}
        aria-expanded={expanded}
        onClick={() => setExpanded((value) => !value)}
      >
        {expanded ? <ChevronDownIcon size={12} /> : <ChevronRightIcon size={12} />}
        <FolderIcon size={14} />
        <span>{entry.name}</span>
      </ArcButton>
      {expanded && <Branch {...props} ancestorDirs={ancestorDirs} path={entry.path} />}
    </li>
  );
}
