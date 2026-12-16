import { useState } from "react";
import type { TutorSessionSnapshot } from "../core/contracts";

export type TutorTabIndicator = "none" | "streaming" | "unread" | "permission";

export function getAssistantActivitySignature(
  snapshot: TutorSessionSnapshot | null
): string {
  if (!snapshot) return "";
  const parts: string[] = [];
  for (const msg of snapshot.messages) {
    if (msg.role !== "assistant") continue;
    const permSig = msg.permissions
      .map((perm) => `${perm.id}:${perm.status}`)
      .join(",");
    parts.push(
      `${msg.id}|${msg.status}|${msg.content.length}|${msg.fileChanges.length}|${permSig}`
    );
  }
  return parts.length > 0 ? `${snapshot.workspaceId}:${parts.join(";")}` : "";
}

export function hasPendingTutorPermission(
  snapshot: TutorSessionSnapshot | null
): boolean {
  if (!snapshot) return false;
  if (snapshot.status === "awaitingPermission") return true;
  return snapshot.messages.some((msg) =>
    msg.permissions.some((perm) => perm.status === "pending")
  );
}

export function resolveTutorTabIndicator({
  snapshot,
  workspaceId,
  tutorVisible,
  seenSignature,
}: {
  snapshot: TutorSessionSnapshot | null;
  workspaceId: number | null;
  tutorVisible: boolean;
  seenSignature: string;
}): TutorTabIndicator {
  if (!snapshot || workspaceId === null || snapshot.workspaceId !== workspaceId) {
    return "none";
  }

  if (hasPendingTutorPermission(snapshot)) {
    return "permission";
  }

  if (snapshot.status === "starting" || snapshot.status === "streaming") {
    return "streaming";
  }

  if (!tutorVisible) {
    const currentSignature = getAssistantActivitySignature(snapshot);
    if (currentSignature !== "" && currentSignature !== seenSignature) {
      return "unread";
    }
  }

  return "none";
}

export function useTutorTabIndicator(
  snapshot: TutorSessionSnapshot | null,
  tutorVisible: boolean,
  workspaceId: number | null
): TutorTabIndicator {
  const matchingSnapshot =
    snapshot && workspaceId !== null && snapshot.workspaceId === workspaceId
      ? snapshot
      : null;
  const currentSignature = getAssistantActivitySignature(matchingSnapshot);

  const [seen, setSeen] = useState<{
    workspaceId: number | null;
    signature: string;
  }>({
    workspaceId,
    signature: currentSignature,
  });

  if (seen.workspaceId !== workspaceId) {
    setSeen({
      workspaceId,
      signature: tutorVisible ? currentSignature : "",
    });
  } else if (tutorVisible && seen.signature !== currentSignature) {
    setSeen({ workspaceId, signature: currentSignature });
  } else if (currentSignature === "" && seen.signature !== "") {
    setSeen({ workspaceId, signature: "" });
  }

  return resolveTutorTabIndicator({
    snapshot: matchingSnapshot,
    workspaceId,
    tutorVisible,
    seenSignature: seen.workspaceId === workspaceId ? seen.signature : "",
  });
}
