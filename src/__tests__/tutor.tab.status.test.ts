import { describe, expect, it } from "vitest";
import type { TutorMessage, TutorPermissionRequest, TutorSessionSnapshot } from "../core/contracts";
import {
  getAssistantActivitySignature,
  resolveTutorTabIndicator,
} from "../tutor/tutorTabStatus";

function makePermission(
  overrides: Partial<TutorPermissionRequest> = {}
): TutorPermissionRequest {
  return {
    id: "perm-1",
    turnId: "turn-1",
    kind: "execute",
    title: "Run go test",
    targetPath: null,
    command: "go test ./...",
    outsideWorkspace: false,
    sensitive: false,
    highRisk: false,
    status: "pending",
    createdAt: "2026-01-01T00:00:00Z",
    resolvedAt: null,
    ...overrides,
  };
}

function makeMessage(overrides: Partial<TutorMessage> = {}): TutorMessage {
  return {
    id: "msg-1",
    turnId: "turn-1",
    role: "assistant",
    content: "Hello",
    teachingStyle: "socratic",
    status: "completed",
    error: null,
    permissions: [],
    fileChanges: [],
    createdAt: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

function makeSnapshot(
  overrides: Partial<TutorSessionSnapshot> = {}
): TutorSessionSnapshot {
  return {
    workspaceId: 1,
    status: "ready",
    processRunning: true,
    sessionReused: false,
    preset: "claudeCode",
    command: "claude-agent-acp",
    agentName: "Claude Code",
    permissionPolicy: "guided_readonly",
    teachingStyle: "socratic",
    activeTurnId: null,
    lastError: null,
    canRetry: false,
    messages: [],
    ...overrides,
  };
}

describe("resolveTutorTabIndicator", () => {
  it("returns none when snapshot is null, belongs to another workspace, or has no unseen updates", () => {
    expect(
      resolveTutorTabIndicator({
        snapshot: null,
        workspaceId: 1,
        tutorVisible: false,
        seenSignature: "",
      })
    ).toBe("none");

    const otherWs = makeSnapshot({
      workspaceId: 2,
      status: "streaming",
      messages: [makeMessage({ status: "streaming", content: "working" })],
    });
    expect(
      resolveTutorTabIndicator({
        snapshot: otherWs,
        workspaceId: 1,
        tutorVisible: false,
        seenSignature: "",
      })
    ).toBe("none");

    const seenSnap = makeSnapshot({
      messages: [makeMessage({ content: "Already read" })],
    });
    expect(
      resolveTutorTabIndicator({
        snapshot: seenSnap,
        workspaceId: 1,
        tutorVisible: false,
        seenSignature: getAssistantActivitySignature(seenSnap),
      })
    ).toBe("none");
  });

  it("prioritizes pending permission over streaming and unread, even while tutor tab is visible", () => {
    const permSnap = makeSnapshot({
      status: "awaitingPermission",
      messages: [
        makeMessage({
          status: "streaming",
          content: "Checking...",
          permissions: [makePermission({ status: "pending" })],
        }),
      ],
    });
    expect(
      resolveTutorTabIndicator({
        snapshot: permSnap,
        workspaceId: 1,
        tutorVisible: false,
        seenSignature: "",
      })
    ).toBe("permission");
    expect(
      resolveTutorTabIndicator({
        snapshot: permSnap,
        workspaceId: 1,
        tutorVisible: true,
        seenSignature: getAssistantActivitySignature(permSnap),
      })
    ).toBe("permission");
  });

  it("reports streaming while starting or streaming, and transitions to unread once completed while hidden", () => {
    const started = makeSnapshot({
      status: "streaming",
      messages: [makeMessage({ status: "streaming", content: "Part 1" })],
    });
    const sigBeforeSwitch = getAssistantActivitySignature(started);

    expect(
      resolveTutorTabIndicator({
        snapshot: started,
        workspaceId: 1,
        tutorVisible: false,
        seenSignature: sigBeforeSwitch,
      })
    ).toBe("streaming");

    const completed = makeSnapshot({
      status: "ready",
      messages: [makeMessage({ status: "completed", content: "Part 1 + Part 2" })],
    });
    expect(
      resolveTutorTabIndicator({
        snapshot: completed,
        workspaceId: 1,
        tutorVisible: false,
        seenSignature: sigBeforeSwitch,
      })
    ).toBe("unread");

    // Once user views AI Tutor, unread clears immediately.
    expect(
      resolveTutorTabIndicator({
        snapshot: completed,
        workspaceId: 1,
        tutorVisible: true,
        seenSignature: sigBeforeSwitch,
      })
    ).toBe("none");
  });
});
