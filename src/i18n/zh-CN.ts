import type {
  AccentPreset,
  AcpAgentPreset,
  CheckKind,
  CompletionState,
  ContextDimension,
  ContextQuoteSource,
  ErrorCode,
  HostTool,
  LanguageStatus,
  MetricEventName,
  OptionalLsp,
  PermissionPolicy,
  ProbeProblem,
  ProbeStatus,
  StoreDetailKey,
  TeachingStyle,
  TutorPermissionKind,
  TutorPermissionStatus,
} from "../core/contracts";

export interface Messages {
  verification: {
    run: string;
    running: string;
    results: string;
    empty: string;
    expected: string;
    actual: string;
    raw: string;
    complete: string;
    completed: string;
    reset: string;
    resetTitle: string;
    resetDetail: string;
    export: string;
    required: string;
    status: Record<"running" | "passed" | "failed" | "timedOut" | "skipped", string>;
    diffLabels: Record<string, string>;
    diffValues: Record<string, string>;
  };
  guided: {
    regionLabel: string;
    objectivesLabel: string;
    stepFind: string;
    stepEdit: string;
    stepVerify: string;
    stepDone: string;
    stepCurrent: string;
    stepPending: string;
    showTools: string;
    hideTools: string;
    showManual: string;
    hideManual: string;
    authorNote: string;
    authorNoteAria: string;
    whatLabel: string;
    whyLabel: string;
    pinnedLabel: string;
    closeNote: string;
    focusTarget: string;
    verifyAction: string;
    verifyAgain: string;
    verifying: string;
    readyToEdit: string;
    readyToVerify: string;
    checkingStatus: string;
    failedTitle: string;
    failedSummary: string;
    returnToEdit: string;
    completeTitle: string;
    completeSummary: string;
    partialTitle: string;
    partialSummary: string;
    partialSelfChecksSummary: string;
    passedCasesCount: string;
    failedCasesCount: string;
    checkRegionLabel: string;
  };
  changeExplanations: {
    trigger: string;
    triggerAria: string;
    indexTitle: string;
    indexSubtitle: string;
    closeIndex: string;
    summaryCount: string;
    summaryChangeOne: string;
    summaryChangeOther: string;
    summaryFileOne: string;
    summaryFileOther: string;
    groupedByFileAria: string;
    emptyOverlapping: string;
    resultingBehaviorLabel: string;
    referenceRangeLabel: string;
    goToCode: string;
    focusInlineNote: string;
    inlineMarkerLabel: string;
    inlineMarkerAria: string;
    viewResultingBehavior: string;
    shortcutHint: string;
    fileMissingBadge: string;
    fileMissingHint: string;
  };
  skipToMain: string;
  brandTitle: string;
  dismissToast: string;
  topbar: {
    homeTooltip: string;
    courseMenuLabel: string;
    courseMenuEmpty: string;
    builtinGroupLabel: string;
    importedGroupLabel: string;
    importLocalAction: string;
    backToHomeAction: string;
    progressLabel: string;
    focusModeLabel: string;
    focusModeTooltip: string;
    envStatusLabel: string;
    envStatusTooltip: string;
    appearance: string;
    appearanceTooltip: string;
    tutorLabel: string;
    tutorTooltip: string;
    settingsLabel: string;
    settingsTooltip: string;
  };
  welcome: {
    ariaLabel: string;
    heroTitle: string;
    heroSubtitle: string;
    primaryCtaContinue: string;
    primaryCtaStart: string;
    secondaryCtaImport: string;
    resumeSummaryPrefix: string;
    localFirstSummary: string;
    footerDesktop: string;
    footerLanguages: string;
    footerTutor: string;
    coursesHeading: string;
    filterGroupLabel: string;
    filterAll: string;
    importedBadge: string;
    recentHeading: string;
    newCoursePack: string;
    recentEmptyTitle: string;
    recentEmptyHint: string;
  };
  importModal: {
    title: string;
    subtitle: string;
    close: string;
    modeGroupLabel: string;
    modeMarkdown: string;
    modePack: string;
    pathLabelMarkdown: string;
    pathLabelPack: string;
    pathPlaceholderMarkdown: string;
    pathPlaceholderPack: string;
    browseFile: string;
    browseDir: string;
    hintMarkdown: string;
    hintPack: string;
    cancel: string;
    submitMarkdown: string;
    submitPack: string;
    submitGit: string;
    submitting: string;
    pathRequired: string;
  };
  coursePack: {
    gitMode: string;
    gitUrl: string;
    gitUrlPlaceholder: string;
    gitHint: string;
    gitRefresh: string;
    gitBadge: string;
    gitLoading: string;
    gitTrustTitle: string;
    gitUrlRequired: string;
    authorMode: string;
    authorActionLabel: string;
    authorActionCreate: string;
    authorActionOpen: string;
    courseName: string;
    courseNamePlaceholder: string;
    courseNameRequired: string;
    language: string;
    draftDirectory: string;
    draftHint: string;
    draftOpenHint: string;
    referenceSolution: string;
    createDraft: string;
    openDraft: string;
    draftTitle: string;
    sourceFile: string;
    sourceEditor: string;
    diagnostics: string;
    previewUnavailableTitle: string;
    previewUnavailable: string;
    trial: string;
    trialTitle: string;
    returnDraft: string;
    trialHint: string;
    draftConflict: string;
    diagnosticReasons: Record<string, string>;
  };
  comparison: {
    referenceTrigger: string;
    replaceFile: string;
    starterTrigger: string;
    referenceTitle: string;
    starterTitle: string;
    myCode: string;
    currentFile: string;
    starter: string;
    chooseFile: string;
    selectFile: string;
    referenceEmpty: string;
    starterEmpty: string;
    referenceApply: string;
    starterApply: string;
    mergeIntoCurrent: string;
    restoreIntoCurrent: string;
    backToEditor: string;
    reloadDiff: string;
    inlineRegionLabel: string;
    stale: string;
    draft: string;
  };
  execution: {
    run: string;
    changeCwd: string;
    cwd: string;
    cwdHint: string;
    resetCwd: string;
    confirmTitle: string;
    confirmDetail: string;
    confirmAction: string;
    terminal: string;
    terminals: string;
    newTerminal: string;
    clear: string;
    maximize: string;
    restore: string;
    close: string;
    stop: string;
    restart: string;
    daemon: string;
    running: string;
    exited: string;
    port: string;
    portConflict: string;
    showService: string;
    askAI: string;
    tutorUnavailable: string;
    copyErrors: string;
  };
  workspace: {
    languageStatus: Record<LanguageStatus, string>;
    choose: string;
    change: string;
    resume: string;
    chooseHint: string;
    trust: string;
    revokeTrust: string;
    trustTitle: string;
    previewHint: string;
    trustDetail: string;
    files: string;
    tabs: string;
    openFile: string;
    openChapterFile: string;
    loading: string;
    save: string;
    saved: string;
    unsaved: string;
    closeTab: string;
    editFile: string;
    changedOnDisk: string;
    deletedOnDisk: string;
    loadDisk: string;
    keepDraft: string;
    binary: string;
    tooLarge: string;
    missing: string;
    bytes: string;
    compare: string;
    pickComparison: string;
    comparisonName: string;
    comparisonUnavailable: string;
    endCompare: string;
    newFile: string;
    rename: string;
    filePath: string;
    emptyFolder: string;
    openIde: string;
    chooseIde: string;
    cancel: string;
    discard: string;
    switchTitle: string;
    saveAndSwitch: string;
    closeTitle: string;
    saveAndClose: string;
  };
  workbench: {
    ariaLabel: string;
    manualAriaLabel: string;
    stageAriaLabel: string;
    focusRailExpand: string;
    focusRailLabel: string;
    outlineToggle: string;
    outlineTitle: string;
    outlineClose: string;
    outlineSummary: string;
    prevChapter: string;
    nextChapter: string;
    chapterKindGuide: string;
    chapterKindExercise: string;
    defaultChapterTitle: string;
    exerciseCounter: string;
    guideHeaderBadge: string;
    splitterTitle: string;
    splitterAriaLabel: string;
    terminalSplitterTitle: string;
    terminalSplitterAriaLabel: string;
    treeSplitterTitle: string;
    treeSplitterAriaLabel: string;
    tutorSplitterTitle: string;
    tutorSplitterAriaLabel: string;
    reloadTitle: string;
    reloadDetail: string;
    reloadAction: string;
    reloadDismiss: string;
    reloadedToast: string;
    step1Title: string;
    step2Title: string;
    step3Title: string;
    targetFileLabel: string;
    requiresDaemonLabel: string;
    secondaryCommandsTitle: string;
    reflectionsTitle: string;
    linearFallbackNotice: string;
    commandModeDaemon: string;
    commandModeOneshot: string;
    cwdWorkspaceRoot: string;
    copyCommand: string;
    copiedCommandToast: string;
    copyFailedToast: string;
    readOnlyPreviewBadge: string;
    builtinBadge: string;
    localMarkdownBadge: string;
    localPackBadge: string;
    checkKinds: Record<CheckKind, string>;
  };
  runtime: {
    settingsTab: string;
    refresh: string;
    readyCount: string;
    installingCount: string;
    manage: string;
    close: string;
    install: string;
    installFor: string;
    retry: string;
    retryFor: string;
    preferManaged: string;
    preferFor: string;
    system: string;
    managed: string;
    managedTag: string;
    installDir: string;
    optionalLsp: string;
    progressLabel: string;
    preparing: string;
    downloading: string;
    extracting: string;
    installed: string;
    status: Record<ProbeStatus, string>;
    problems: Record<ProbeProblem, string>;
    toolNames: Record<HostTool, string>;
    checking: string;
    lspGuidance: Record<OptionalLsp, string>;
  };
  appearance: {
    dialogLabel: string;
    title: string;
    close: string;
    accentLabel: string;
    accentGroupLabel: string;
    copyConfig: string;
    copiedToast: string;
    copyFailedToast: string;
    themeLabel: string;
    themeGroupLabel: string;
    homeThemeLabel: string;
    homeThemeGroupLabel: string;
    workbenchThemeLabel: string;
    workbenchThemeGroupLabel: string;
    themeLight: string;
    themeDark: string;
    codeSizeLabel: string;
    codeSizeGroupLabel: string;
    sizeCompact: string;
    sizeStandard: string;
    sizeLarge: string;
    codePreviewLabel: string;
    localeLabel: string;
    localeGroupLabel: string;
    accents: Record<AccentPreset, string>;
  };
  tutor: {
    settingsTab: string;
    protocolBadge: string;
    settingsIntro: string;
    connectionSectionTitle: string;
    handshakeSectionTitle: string;
    handshakeIdleHint: string;
    handshakeStatusIdle: string;
    handshakeStatusTesting: string;
    handshakeStatusOk: string;
    handshakeStatusFailed: string;
    policySectionHint: string;
    styleSectionHint: string;
    presetLabel: string;
    customPresetLabel: string;
    presets: Record<AcpAgentPreset, string>;
    commandLabel: string;
    commandPlaceholder: string;
    commandHint: string;
    guidance: {
      openSettingsAction: string;
      presets: Record<
        AcpAgentPreset,
        {
          setupHint: string;
          installSummary: string;
          installCommand: string | null;
          authSummary: string;
          loginCommand: string | null;
        }
      >;
    };
    policyLabel: string;
    policyGroupLabel: string;
    policies: Record<PermissionPolicy, { title: string; description: string }>;
    styleLabel: string;
    styleGroupLabel: string;
    styles: Record<TeachingStyle, string>;
    testHandshake: string;
    testingHandshake: string;
    handshakeOk: string;
    saveConfig: string;
    savedConfigToast: string;
    drawerTitle: string;
    drawerAriaLabel: string;
    closeDrawer: string;
    configureAgent: string;
    clearSession: string;
    emptyTitle: string;
    emptyHint: string;
    untrustedTitle: string;
    untrustedHint: string;
    noWorkspaceTitle: string;
    noWorkspaceHint: string;
    composerLabel: string;
    composerPlaceholder: string;
    send: string;
    stop: string;
    retry: string;
    streaming: string;
    starting: string;
    cancelled: string;
    reusedBadge: string;
    lazyIdleBadge: string;
    permissionTitle: string;
    permissionKinds: Record<TutorPermissionKind, string>;
    permissionStatuses: Record<TutorPermissionStatus, string>;
    outsideWorkspaceWarning: string;
    highRiskWarning: string;
    sensitiveBlockedDetail: string;
    allow: string;
    deny: string;
    fileChangedLabel: string;
    viewDiff: string;
    diffDialogTitle: string;
    diffBefore: string;
    diffAfter: string;
    openInEditor: string;
    newFileBefore: string;
    selection: {
      ariaLabel: string;
      explainConcept: string;
      explainCode: string;
      checkIssues: string;
      diagnoseError: string;
      ask: string;
    };
    quickPrompts: {
      explainConcept: string;
      explainCode: string;
      checkIssues: string;
      diagnoseError: string;
      checkFailure: string;
      verificationPanel: string;
      reflection: string;
      portConflict: string;
    };
    context: {
      quoteCardLabel: string;
      dismissQuote: string;
      sources: Record<ContextQuoteSource, string>;
      chipsGroupLabel: string;
      dimensions: Record<ContextDimension, string>;
      terminalErrorsChip: string;
      verificationChip: string;
      removeChip: string;
      previewChip: string;
      closePreview: string;
      restoreAll: string;
      tokenBudget: string;
      trimmedBadge: string;
      trimmedChipHint: string;
      trimmedEmptyPreview: string;
      sensitiveFilteredBadge: string;
      askAiAction: string;
      askAiReflection: string;
      askAiCheckFailure: string;
      askAiVerificationPanel: string;
      preview: {
        chapterHeading: string;
        chapterKindLabel: string;
        entryFileLabel: string;
        checksHeading: string;
        activeFileHeading: string;
        activeFileHeadingNoRange: string;
        terminalErrorsHeading: string;
        verificationHeading: string;
        completionStates: Record<CompletionState, string>;
        checkPending: string;
        checkDiffLine: string;
        failedTestLine: string;
        rawOutputHeading: string;
        truncatedNotice: string;
        earlierOmittedNotice: string;
      };
    };
  };
  stores: Record<StoreDetailKey, string>;
  settings: {
    returnToWorkspace: string;
    activeWorkspaceLabel: string;
    categoriesLabel: string;
    tabs: {
      tutor: string;
      runtime: string;
      editor: string;
      privacy: string;
    };
    editor: {
      intro: string;
      externalIdeLabel: string;
      externalIdeHint: string;
      shortcutsHeading: string;
      shortcutFocusMode: string;
      shortcutSaveFile: string;
      shortcutCloseOverlay: string;
    };
    privacy: {
      bannerTitle: string;
      bannerBody: string;
      zeroTelemetryBadge: string;
      trustHeading: string;
      trustHint: string;
      trustEmpty: string;
      trustKindLocal: string;
      trustKindGit: string;
      revokeTrust: string;
      trustRevokedToast: string;
      activityHeading: string;
      activityHint: string;
      activitySummary: string;
      clearActivityTitle: string;
      clearActivityHint: string;
      clearActivityAction: string;
      clearActivityToast: string;
      workspaceDataHeading: string;
      workspaceDataHint: string;
      noActiveWorkspaceHint: string;
      untrustedWorkspaceHint: string;
      clearTutorTitle: string;
      clearTutorHint: string;
      clearTutorAction: string;
      clearTutorToast: string;
      resetProgressTitle: string;
      resetProgressHint: string;
      resetProgressAction: string;
      resetProgressConfirm: string;
      resetProgressToast: string;
      metricsHeading: string;
      metricsHint: string;
      metricsPathLabel: string;
      metricsRefresh: string;
      metricsTotalLabel: string;
      metricsEmpty: string;
      metricsLoading: string;
      metricLabels: Record<MetricEventName, string>;
    };
  };
  errors: Record<ErrorCode, string>;
  relativeTime: {
    justNow: string;
    minutesAgo: string;
    hoursAgo: string;
    daysAgo: string;
  };
  camp: {
    ariaLabel: string;
    navLabel: string;
    brandBackToOverview: string;
    quickFindButton: string;
    collapseSidebar: string;
    expandSidebar: string;
    importCourse: string;
    switchHomeThemeToDark: string;
    switchHomeThemeToLight: string;
    views: {
      overview: string;
      catalog: string;
      workspaces: string;
    };
    sidebar: {
      recentHeading: string;
      recentEmpty: string;
      newCourse: string;
      shortcuts: string;
    };
    hero: {
      ariaLabel: string;
      progressAriaLabel: string;
      segmentLabel: string;
      nextExerciseHint: string;
      allCompletedHint: string;
      readyToStartHint: string;
      ctaContinue: string;
      ctaStart: string;
      ctaReview: string;
      chaptersTrigger: string;
    };
    courses: {
      myCoursesHeading: string;
      catalogHeading: string;
      filterLabel: string;
      statusFilterLabel: string;
      languageFilterLabel: string;
      filterAll: string;
      filterActive: string;
      filterNew: string;
      filterAllLanguages: string;
      builtinBadge: string;
      emptyFiltered: string;
    };
    activity: {
      heading: string;
      streakLabel: string;
      streakUnit: string;
      totalLabel: string;
      totalUnit: string;
      emptyTitle: string;
      emptyHint: string;
      heatmapAriaLabel: string;
      dayTooltip: string;
      monthLabel: string;
      hoverHint: string;
      legendLow: string;
      legendHigh: string;
    };
    workspaces: {
      heading: string;
      emptyTitle: string;
      emptyHint: string;
      progressCount: string;
    };
  };
  commandPalette: {
    title: string;
    chaptersTitle: string;
    coursesTitle: string;
    close: string;
    placeholderHome: string;
    placeholderWorkbench: string;
    placeholderChapters: string;
    placeholderCourses: string;
    emptyResults: string;
    groups: {
      chapters: string;
      files: string;
      courses: string;
      recents: string;
      switchCourse: string;
    };
    currentChapterTag: string;
    guideChapterTag: string;
    exerciseChapterTag: string;
    resultsAriaLabel: string;
  };
  workshop: {
    topbarAriaLabel: string;
    backHome: string;
    quickFind: string;
    chapterPickerTitle: string;
    switchWorkshopThemeToDark: string;
    switchWorkshopThemeToLight: string;
    leftRailAriaLabel: string;
    switchCourse: string;
    railModeAriaLabel: string;
    railTabChapters: string;
    railTabFiles: string;
    chapterListAriaLabel: string;
    progressAriaLabel: string;
    chapterStates: {
      new: string;
      current: string;
      running: string;
      passed: string;
      failure: string;
    };
    filesLockedHint: string;
    filesUntrustedHint: string;
    locateActiveFile: string;
    refreshFiles: string;
    leftSplitterAriaLabel: string;
    leftSplitterTitle: string;
    rightSplitterAriaLabel: string;
    rightSplitterTitle: string;
    rightTabsAriaLabel: string;
    tabInstructions: string;
    tabTutor: string;
    tutorStatusStreaming: string;
    tutorStatusUnread: string;
    tutorStatusPermission: string;
    gateAriaLabel: string;
    gateReadOnlyHint: string;
    bottomPaneAriaLabel: string;
    bottomTabsAriaLabel: string;
    nextExercise: string;
    selfChecksHeading: string;
    selfCheckPendingHint: string;
    selfCheckReadyHint: string;
    checksUnboundHint: string;
    checksUntrustedHint: string;
    terminalLockedHint: string;
    guideNoChecksHint: string;
    manualExerciseHint: string;
    daemonRunningIndicator: string;
    daemonStaleIndicator: string;
    daemonStaleShort: string;
    daemonStaleNotice: string;
  };
  shortcutsModal: {
    title: string;
    close: string;
    quickFind: string;
    focusMode: string;
    saveFile: string;
    runChecks: string;
    closeOverlay: string;
  };
}

export const zhCN: Messages = {
  verification: {
    run: "运行验收",
    running: "验收中…",
    results: "验收结果",
    empty: "运行验收后在这里查看结果。",
    expected: "预期",
    actual: "实际",
    raw: "原始输出",
    complete: "标记完成",
    completed: "已完成",
    reset: "重置进度",
    resetTitle: "重置学习进度",
    resetDetail: "清除当前工作区的完成记录和验收结果。代码会保留。",
    export: "导出学习记录",
    required: "必选",
    status: {
      running: "运行中",
      passed: "通过",
      failed: "失败",
      timedOut: "超时",
      skipped: "已跳过",
    },
    diffLabels: {
      response: "响应",
      status: "状态码",
      bodyContains: "响应体包含",
      bodyEquals: "响应体完全匹配",
      exitCode: "退出码",
      forbidOutput: "禁止输出",
      outputLimit: "输出大小上限",
      goTestReport: "Go 测试报告",
      jsTsTestReport: "JS/TS 测试报告",
      pytestReport: "pytest 测试报告",
      junitReport: "JUnit 测试报告",
    },
    diffValues: {
      pass: "通过",
      missingOrFailed: "未运行或未通过",
      ambiguousTestName: "测试名称匹配不唯一",
    },
  },
  guided: {
    regionLabel: "引导式练习工作区",
    objectivesLabel: "当前练习步骤",
    stepFind: "定位代码",
    stepEdit: "修改代码",
    stepVerify: "运行验收",
    stepDone: "已完成",
    stepCurrent: "当前步骤",
    stepPending: "待完成",
    showTools: "工作区工具",
    hideTools: "收起工作区工具",
    showManual: "完整手册",
    hideManual: "收起手册",
    authorNote: "作者说明",
    authorNoteAria: "作者说明：{objective}",
    whatLabel: "改动内容",
    whyLabel: "原因说明",
    pinnedLabel: "已固定",
    closeNote: "关闭说明",
    focusTarget: "定位目标代码",
    verifyAction: "运行验收",
    verifyAgain: "重新验收",
    verifying: "验收中…",
    readyToEdit: "修改高亮的目标代码，然后运行课程测试套件进行验收。",
    readyToVerify: "已检测到代码改动，点击运行验收执行课程测试套件。",
    checkingStatus: "正在保存修改并运行课程测试套件…",
    failedTitle: "验收未通过",
    failedSummary: "查看下方预期与实际结果，回到高亮代码继续修改。",
    returnToEdit: "回到目标代码",
    completeTitle: "练习已完成",
    completeSummary: "全部测试已通过，工作区学习进度已保存。",
    partialTitle: "仍有必选验收未完成",
    partialSummary: "部分检查已运行或被跳过，完成所有必选验收后才会标记本练习完成。",
    partialSelfChecksSummary: "自动验收已通过，请完成剩余必选自查项以完成本练习。",
    passedCasesCount: "{passed}/{total} 条测试通过",
    failedCasesCount: "{failed}/{total} 条测试未通过",
    checkRegionLabel: "练习验收与反馈",
  },
  changeExplanations: {
    trigger: "变更说明",
    triggerAria: "展开或收起按文件分组的变更说明索引",
    indexTitle: "变更说明",
    indexSubtitle: "按文件浏览与当前工作区差异重叠的作者说明。",
    closeIndex: "关闭变更说明索引",
    summaryCount: "{changes} · {files}",
    summaryChangeOne: "{count} 处变更",
    summaryChangeOther: "{count} 处变更",
    summaryFileOne: "{count} 个文件",
    summaryFileOther: "{count} 个文件",
    groupedByFileAria: "按文件分组的变更说明",
    emptyOverlapping: "当前工作区改动与课程作者说明没有重叠范围。",
    resultingBehaviorLabel: "改动后的行为",
    referenceRangeLabel: "参考解答 {range}",
    goToCode: "跳转到代码",
    focusInlineNote: "聚焦行内说明",
    inlineMarkerLabel: "改动 / 原因",
    inlineMarkerAria: "变更说明：{title}",
    viewResultingBehavior: "查看改动后行为",
    shortcutHint: "在编辑器中聚焦行内说明。",
    fileMissingBadge: "缺失",
    fileMissingHint: "工作区中尚无此文件；可先创建文件或对比参考解答。",
  },
  skipToMain: "跳到主内容",
  brandTitle: "CodeLab Studio",
  dismissToast: "关闭提示",
  topbar: {
    homeTooltip: "返回课程主页",
    courseMenuLabel: "切换或导入课程",
    courseMenuEmpty: "选择课程",
    builtinGroupLabel: "内置课程包",
    importedGroupLabel: "已导入课程",
    importLocalAction: "导入本地 Markdown / Git 或创作课程包…",
    backToHomeAction: "返回课程主页",
    progressLabel: "实战练习进度",
    focusModeLabel: "专注模式",
    focusModeTooltip: "折叠 / 展开左侧手册（⌘/Ctrl + B）",
    envStatusLabel: "运行环境",
    envStatusTooltip: "本机环境与四语言托管运行时状态",
    appearance: "外观",
    appearanceTooltip: "外观定制：双主题、8 组强调色、代码字号与界面语言",
    tutorLabel: "AI 助教",
    tutorTooltip: "展开 / 收起本机 ACP 助教抽屉",
    settingsLabel: "设置",
    settingsTooltip: "设置（ACP 助教、四语言运行时、编辑器与桌面、隐私与本地数据）",
  },
  welcome: {
    ariaLabel: "课程主页",
    heroTitle: "开始今天的本地实战。",
    heroSubtitle:
      "打开本地实践手册或课程包，在同一窗口里读文档、写代码、跑终端与自动验收。",
    primaryCtaContinue: "继续上次工作区：{title}",
    primaryCtaStart: "开始内置 Go / GoFrame 实战",
    secondaryCtaImport: "导入本地 Markdown / 课程包",
    resumeSummaryPrefix: "最近进度 · {title}",
    localFirstSummary: "本地优先 · 零登录、离线完整可用",
    footerDesktop: "开源本地桌面端",
    footerLanguages: "支持 Go / JS·TS / Python / Java",
    footerTutor: "支持本机 ACP 助教",
    coursesHeading: "选择一门课程开始",
    filterGroupLabel: "按语言筛选",
    filterAll: "全部",
    importedBadge: "已导入",
    recentHeading: "最近的工作区",
    newCoursePack: "+ 创作新课程包",
    recentEmptyTitle: "暂无最近打开的工作区",
    recentEmptyHint:
      "从上方选择内置课程或导入本地课程包后，你的工作区记录将显示在这里。",
  },
  importModal: {
    title: "导入或创作课程包",
    subtitle: "打开 Markdown，导入本地或 Git 课程包，或开始创作草稿。",
    close: "关闭导入窗口",
    modeGroupLabel: "选择导入方式",
    modeMarkdown: "单文件 Markdown",
    modePack: "本地课程包目录",
    pathLabelMarkdown: "本地 Markdown 文件路径",
    pathLabelPack: "本地课程包目录路径",
    pathPlaceholderMarkdown: "/path/to/handbook.md",
    pathPlaceholderPack: "/path/to/my-course-pack",
    browseFile: "浏览 .md 文件",
    browseDir: "浏览目录",
    hintMarkdown: "自动按 H2 切分章节、推断 bash/sh/zsh 命令块，并严格清洗 HTML。",
    hintPack: "读取 codelab.json、入口 Markdown 与可选 .codelab-checks.json 验收清单。",
    cancel: "取消",
    submitMarkdown: "打开 Markdown 手册",
    submitPack: "导入课程包",
    submitGit: "拉取 Git 课程包",
    submitting: "解析中…",
    pathRequired: "请先输入或选择一个有效的本地绝对路径。",
  },
  coursePack: {
    gitMode: "Git 仓库",
    gitUrl: "Git 仓库 URL",
    gitUrlPlaceholder: "https://example.org/team/course.git",
    gitHint: "缓存仓库，授信前可预览课程语言和章节。",
    gitRefresh: "拉取上游更新",
    gitBadge: "Git 课程包",
    gitLoading: "正在获取仓库…",
    gitTrustTitle: "信任此 Git 课程包？",
    gitUrlRequired: "请输入 Git 仓库 URL。",
    authorMode: "创作课程包",
    authorActionLabel: "草稿操作",
    authorActionCreate: "新建草稿",
    authorActionOpen: "打开已有草稿",
    courseName: "课程名称",
    courseNamePlaceholder: "例如：Go 并发实战",
    courseNameRequired: "请先填写课程名称再创建新草稿。",
    language: "语言",
    draftDirectory: "课程包目录",
    draftHint: "选择空目录或输入新目录路径。",
    draftOpenHint: "选择包含 codelab.json 的已有课程包目录。",
    referenceSolution: "包含参考解答",
    createDraft: "创建草稿",
    openDraft: "打开草稿",
    draftTitle: "课程包草稿",
    sourceFile: "源文件",
    sourceEditor: "源码编辑器",
    diagnostics: "Schema 诊断",
    previewUnavailableTitle: "课程预览暂不可用",
    previewUnavailable: "修复源文件诊断后可恢复课程预览。",
    trial: "试跑",
    trialTitle: "试跑工作区",
    returnDraft: "返回草稿",
    trialHint: "保存源文件编辑，在临时试跑工作区中以学习者视角试跑课程。",
    draftConflict: "磁盘上的源文件已变更。请重新加载文件或保留编辑。",
    diagnosticReasons: {
      MISSING_MANIFEST: "缺少课程包清单（codelab.json）。",
      MANIFEST_READ_FAILED: "无法读取课程包清单（codelab.json）。",
      CHECKS_READ_FAILED: "无法读取验收规则文件（.codelab-checks.json）。",
      INVALID_JSON: "JSON 格式无效。",
      INVALID_STRUCTURE: "缺少必填项目或类型有误。",
      UNSUPPORTED_SCHEMA_VERSION: "不支持该 Schema 版本。",
      UNSUPPORTED_CHAPTER_KIND: "不支持该章节类型（仅支持导读或练习）。",
      UNSUPPORTED_LANGUAGE: "不支持该课程语言（仅支持 Go、JS/TS、Python 或 Java）。",
      UNSUPPORTED_CHECK_TYPE: "不支持该验收项类型。",
      INVALID_TIMEOUT: "验收超时时间必须在 1 至 600 秒之间。",
      EMPTY_REQUIRED_FIELD: "必填字段为空。",
      EMPTY_CHAPTER_ID: "必须填写章节 ID。",
      DUPLICATE_ID: "此标识符已被使用。",
      INVALID_REFERENCE_PATH: "目标参考文件路径必须是工作区内的相对路径。",
      INVALID_LINE_RANGE: "目标代码行范围必须从 1 开始且结束行不小于起始行。",
    },
  },
  comparison: {
    referenceTrigger: "对比参考",
    starterTrigger: "对比初始模板",
    referenceTitle: "参考解答",
    starterTitle: "初始模板",
    myCode: "我的代码",
    currentFile: "当前工作区文件",
    starter: "初始模板",
    chooseFile: "要对比的文件",
    selectFile: "选择初始模板文件",
    referenceEmpty: "当前章节没有参考解答文件。",
    starterEmpty: "当前课程没有可以恢复的初始模板文件。",
    referenceApply: "应用参考解答",
    starterApply: "恢复此文件",
    mergeIntoCurrent: "合并到当前文件",
    restoreIntoCurrent: "恢复到当前文件",
    backToEditor: "返回编辑",
    reloadDiff: "重新加载对比",
    inlineRegionLabel: "代码对比：{source} → {target}",
    stale: "对比期间文件已更改。请重新加载对比查看最新版本。",
    replaceFile: "确认后将用右侧版本替换所选文件。",
    draft: "包含未保存的草稿。",
  },
  execution: {
    run: "运行命令",
    changeCwd: "修改工作目录",
    cwd: "工作目录",
    cwdHint: "输入此工作区内的目录。使用 . 表示工作区根目录。",
    resetCwd: "使用课程目录",
    confirmTitle: "确认高危命令",
    confirmDetail: "此命令将以你的本机权限运行，可能造成破坏性更改。",
    confirmAction: "仍要运行",
    terminal: "终端",
    terminals: "工作区终端",
    newTerminal: "新建终端",
    clear: "清屏",
    maximize: "最大化终端",
    restore: "还原终端大小",
    close: "关闭终端",
    stop: "停止（中断）",
    restart: "重启",
    daemon: "常驻服务",
    running: "运行中",
    exited: "已退出（{code}）",
    port: "端口 {port}",
    portConflict: "本机端口已被占用。",
    showService: "切到服务终端",
    askAI: "问 AI",
    tutorUnavailable: "助教暂不可用。你可以复制终端报错以便排查。",
    copyErrors: "复制终端报错",
  },
  workspace: {
    languageStatus: {
      starting: "{language} LSP 启动中",
      ready: "{language} LSP 就绪",
      missing: "{language} LSP 缺失",
      degraded: "{language} LSP 已降级",
    },
    choose: "选择工作区",
    change: "切换工作区",
    resume: "继续使用工作区",
    chooseHint: "请选择本地目录开始编辑。课程提供初始模板时，空目录会自动复制初始文件。",
    trust: "信任此课程",
    revokeTrust: "撤销信任",
    trustTitle: "信任此本地课程？",
    previewHint: "信任此课程后可打开工作区，并启用本地命令、验收、语言服务和助教。",
    trustDetail: "请仅信任你了解的来源。课程命令可使用当前用户的本地权限运行。",
    files: "文件",
    tabs: "已打开的文件",
    openFile: "从文件树打开一个文件。",
    openChapterFile: "打开 {path}",
    loading: "正在加载编辑器…",
    save: "保存",
    saved: "所有修改已保存",
    unsaved: "有未保存的修改",
    closeTab: "关闭 {path}",
    editFile: "编辑 {path}",
    changedOnDisk: "磁盘文件已更改",
    deletedOnDisk: "磁盘文件已删除",
    loadDisk: "加载磁盘版",
    keepDraft: "保留草稿",
    binary: "二进制文件",
    tooLarge: "文件超过 2 MB 编辑上限",
    missing: "文件已不存在",
    bytes: "{size} 字节",
    compare: "对比文件",
    pickComparison: "请从文件树或标签页选择另一份文本文件。",
    comparisonName: "{left} 与 {right}",
    comparisonUnavailable: "两份文件必须能以文本打开。",
    endCompare: "关闭对比",
    newFile: "新建文件",
    rename: "重命名文件",
    filePath: "工作区内路径",
    emptyFolder: "空目录",
    openIde: "在 IDE 中打开",
    chooseIde: "外部 IDE",
    cancel: "取消",
    discard: "放弃修改",
    switchTitle: "切换工作区前如何处理未保存的修改？",
    saveAndSwitch: "保存并切换",
    closeTitle: "关闭文件前如何处理未保存的修改？",
    saveAndClose: "保存并关闭",
  },
  workbench: {
    ariaLabel: "只读手册工作台",
    manualAriaLabel: "课程实践手册",
    stageAriaLabel: "工作区面板",
    focusRailExpand: "展开手册（⌘/Ctrl + B）",
    focusRailLabel: "手册",
    outlineToggle: "章节大纲",
    outlineTitle: "章节大纲",
    outlineClose: "关闭章节大纲",
    outlineSummary: "共 {chapters} 节 · {exercises} 个实战练习",
    prevChapter: "上一节",
    nextChapter: "下一节",
    chapterKindGuide: "概念导读",
    chapterKindExercise: "实战练习",
    defaultChapterTitle: "概览",
    exerciseCounter: "练习 {current} / {total}",
    guideHeaderBadge: "导读",
    splitterTitle: "拖拽调整手册宽度，双击复原默认分栏",
    splitterAriaLabel: "调整手册与右侧工作区宽度",
    terminalSplitterTitle: "拖拽调整终端与上方工作区高度，双击复原默认高度",
    terminalSplitterAriaLabel: "调整终端与上方工作区高度",
    treeSplitterTitle: "拖拽调整文件树宽度，双击复原默认宽度",
    treeSplitterAriaLabel: "调整文件树与编辑器宽度",
    tutorSplitterTitle: "拖拽调整 AI 助教宽度，双击复原默认宽度",
    tutorSplitterAriaLabel: "调整编辑器与 AI 助教宽度",
    reloadTitle: "本地 Markdown 源文件已被外部修改",
    reloadDetail: "已检测到变更：{file}。点击刷新以同步最新手册内容并保留当前章节定位。",
    reloadAction: "立即刷新",
    reloadDismiss: "忽略",
    reloadedToast: "已刷新手册内容（{title}）",
    step1Title: "启动 / 测试",
    step2Title: "修改代码",
    step3Title: "验收清单",
    targetFileLabel: "目标文件",
    requiresDaemonLabel: "需运行常驻服务：{label}（端口 {port}）",
    secondaryCommandsTitle: "次要调试命令（{count}）",
    reflectionsTitle: "课后思考题",
    linearFallbackNotice: "纯标准 Markdown 教程 · 已按原文顺序呈现并提取可执行命令块",
    commandModeDaemon: "常驻",
    commandModeOneshot: "单次",
    cwdWorkspaceRoot: "工作区根目录",
    copyCommand: "复制命令",
    copiedCommandToast: "已复制命令到剪贴板",
    copyFailedToast: "无法访问剪贴板，请手动复制。",
    readOnlyPreviewBadge: "只读预览",
    builtinBadge: "内置课程包",
    localMarkdownBadge: "本地 Markdown",
    localPackBadge: "本地课程包",
    checkKinds: {
      httpAssert: "HTTP 断言",
      commandTest: "命令测试",
      testSuite: "测试套件",
      selfCheck: "自查项",
    },
  },
  runtime: {
    settingsTab: "四语言运行时",
    refresh: "重新探测",
    checking: "正在探测本机环境…",
    readyCount: "{ready}/{total}",
    installingCount: "安装中 · {count}",
    manage: "管理运行时",
    close: "关闭",
    install: "一键安装",
    installFor: "为 {language} 安装托管运行时",
    retry: "重试",
    retryFor: "重试安装 {language} 托管运行时",
    preferManaged: "优先托管版",
    preferFor: "为 {language} 优先使用托管运行时",
    system: "系统",
    managed: "托管运行时",
    managedTag: "托管",
    installDir: "隔离目录",
    optionalLsp: "可选 LSP",
    progressLabel: "{language} 安装进度",
    preparing: "正在准备安装",
    downloading: "正在下载 {artifact}",
    extracting: "正在解压 {artifact}",
    installed: "托管运行时安装完成",
    status: { ok: "就绪", warn: "需检查", missing: "未找到" },
    problems: {
      versionTooOld: "版本过低",
      timedOut: "探测超时",
      failed: "探测失败",
      proxyDisabled: "模块代理已关闭",
      invalidProxy: "代理配置无效",
    },
    toolNames: {
      bun: "Bun",
      node: "Node.js",
      go: "Go",
      javac: "JDK",
      python3: "python3",
      python: "python",
      uv: "uv",
      uvPython: "Python（通过 uv）",
      git: "git",
      curl: "curl",
      goProxy: "GOPROXY",
      typeScriptLanguageServer: "typescript-language-server",
      gopls: "gopls",
      jdtls: "jdtls",
      pyright: "pyright",
    },
    lspGuidance: {
      typeScriptLanguageServer: "安装托管版 TypeScript 语言服务与 TypeScript 包即可启用补全。",
      gopls: "安装固定版本的托管 gopls 即可启用补全。",
      jdtls: "安装固定版本的 Eclipse JDT 语言服务即可启用补全。",
      pyright: "安装托管版 Pyright 语言服务即可启用补全。",
    },
  },
  appearance: {
    dialogLabel: "外观定制",
    title: "外观定制",
    close: "关闭外观抽屉",
    accentLabel: "强调色",
    accentGroupLabel: "选择强调色",
    copyConfig: "复制主题配置",
    copiedToast: "已复制主题配置（{theme} · {accent}）",
    copyFailedToast: "无法访问剪贴板，请手动复制配置。",
    themeLabel: "主题模式",
    themeGroupLabel: "切换主题模式",
    homeThemeLabel: "首页外观",
    homeThemeGroupLabel: "切换首页外观",
    workbenchThemeLabel: "工坊外观",
    workbenchThemeGroupLabel: "切换工坊外观",
    themeLight: "浅色",
    themeDark: "深色",
    codeSizeLabel: "代码字号",
    codeSizeGroupLabel: "选择代码字号",
    sizeCompact: "紧凑 12.5",
    sizeStandard: "标准 13.5",
    sizeLarge: "大字 15",
    codePreviewLabel: "代码预览",
    localeLabel: "界面语言",
    localeGroupLabel: "切换界面语言",
    accents: {
      neutral: "中性灰",
      violet: "紫罗兰",
      blue: "钴蓝",
      green: "翠绿",
      amber: "琥珀",
      orange: "暖橙",
      coral: "珊瑚",
      rose: "玫红",
    },
  },
  tutor: {
    settingsTab: "ACP 助教",
    protocolBadge: "ACP · JSON-RPC 2.0 / stdio",
    settingsIntro:
      "直接复用你本机已认证的 ACP 编码 Agent，仅在首次提问或握手测试时按需启动进程。",
    connectionSectionTitle: "ACP Agent 配置",
    handshakeSectionTitle: "握手测试与连接反馈",
    handshakeIdleHint: "点击下方按钮执行轻量 ACP initialize 握手，验证本机 CLI 可正常响应。",
    handshakeStatusIdle: "未测试",
    handshakeStatusTesting: "测试中…",
    handshakeStatusOk: "已连接",
    handshakeStatusFailed: "握手失败",
    policySectionHint: "默认采用引导只读策略，排查流畅无打断，同时拦截敏感文件与未授权写入/执行。",
    styleSectionHint: "控制助教回答问题的引导方式，也可在 AI 助教抽屉顶部随时切换。",
    presetLabel: "本机 ACP Agent 预设",
    customPresetLabel: "自定义",
    presets: {
      claudeCode: "Claude Code（claude-agent-acp）",
      geminiCli: "Gemini CLI（gemini --acp）",
      codexCli: "Codex CLI（codex-acp）",
      openCode: "OpenCode（opencode acp）",
      custom: "自定义 ACP 启动命令",
    },
    commandLabel: "启动命令",
    commandPlaceholder: "例如：my-agent --acp",
    commandHint: "切换 Agent 或启动命令后，将在下次发问时自动重建当前工作区的 ACP 会话。",
    guidance: {
      openSettingsAction: "打开 ACP 助教设置",
      presets: {
        claudeCode: {
          setupHint:
            "通过本机 Claude Agent ACP 适配器（@agentclientprotocol/claude-agent-acp）连接，直接复用已有 Claude Code 登录状态（claude auth login）。",
          installSummary: "请先在终端全局安装 Claude Agent ACP 适配器，然后重新测试握手或重试：",
          installCommand: "npm install -g @agentclientprotocol/claude-agent-acp",
          authSummary: "请先在终端使用 Claude Code 完成登录（直接复用本机登录态），然后重试：",
          loginCommand: "claude auth login",
        },
        geminiCli: {
          setupHint: "直接通过本机 Gemini CLI（gemini --acp）连接，复用本机已有登录状态。",
          installSummary: "请先在终端全局安装 Gemini CLI 并确认 gemini 位于 PATH 中，然后重试：",
          installCommand: "npm install -g @google/gemini-cli",
          authSummary: "请先在终端运行 Gemini CLI 完成登录，然后重试：",
          loginCommand: "gemini",
        },
        codexCli: {
          setupHint:
            "通过本机 Codex ACP 适配器（@agentclientprotocol/codex-acp）连接，直接复用已有 Codex CLI 登录状态（codex login）。",
          installSummary: "请先在终端全局安装 Codex ACP 适配器，然后重新测试握手或重试：",
          installCommand: "npm install -g @agentclientprotocol/codex-acp",
          authSummary: "请先在终端使用 Codex CLI 完成登录（直接复用本机登录态），然后重试：",
          loginCommand: "codex login",
        },
        openCode: {
          setupHint: "直接通过本机 OpenCode（opencode acp）连接，复用本机已有提供方登录。",
          installSummary:
            "请先安装 OpenCode CLI 并确认 opencode 位于 PATH 中，或在上方填写可执行文件绝对路径。",
          installCommand: null,
          authSummary: "请先在终端运行 OpenCode 完成提供方登录，然后重试：",
          loginCommand: "opencode",
        },
        custom: {
          setupHint: "输入任意支持 ACP 协议的本机启动命令或可执行文件绝对路径。",
          installSummary:
            "请确认该可执行文件已安装并位于 PATH 中，或在启动命令中填写完整绝对路径。",
          installCommand: null,
          authSummary: "请先在终端通过该本机 Agent CLI 完成提供方登录，然后重试。",
          loginCommand: null,
        },
      },
    },
    policyLabel: "权限策略",
    policyGroupLabel: "选择 ACP 权限审批策略",
    policies: {
      guided_readonly: {
        title: "引导只读（推荐默认）",
        description:
          "自动放行当前工作区内非敏感文件的只读请求；自动屏蔽 .env / *secret* / *key*；越界读取、所有文件写入与命令执行强制弹出审批卡。",
      },
      strict_ask_all: {
        title: "严格全审批",
        description:
          "除自动屏蔽敏感文件外，包括工作区内文件读取在内的全部工具调用均须经对话流审批卡确认。",
      },
    },
    styleLabel: "教学风格",
    styleGroupLabel: "切换助教教学风格",
    styles: {
      socratic: "引导思考（苏格拉底）",
      direct: "直接解答",
    },
    testHandshake: "测试 ACP 握手",
    testingHandshake: "正在握手测试…",
    handshakeOk: "ACP 握手成功 · {agent}",
    saveConfig: "保存配置",
    savedConfigToast: "已保存 ACP 助教配置",
    drawerTitle: "AI 助教",
    drawerAriaLabel: "本机 ACP 助教抽屉",
    closeDrawer: "关闭 AI 助教抽屉",
    configureAgent: "配置 ACP 助教",
    clearSession: "清空对话",
    emptyTitle: "本机 ACP 助教已就绪",
    emptyHint:
      "采用严格懒启动：仅在你首次发问时拉起本机 ACP Agent，并在当前工作区内复用同一会话。",
    untrustedTitle: "未信任课程已禁止启动 ACP 助教",
    untrustedHint: "请先在工作台授信当前课程，再使用本机 ACP 编码 Agent。",
    noWorkspaceTitle: "请先绑定本地工作区",
    noWorkspaceHint: "选择一个本地工作区目录后即可开启上下文感知的 ACP 助教会话。",
    composerLabel: "向本机 ACP 助教提问",
    composerPlaceholder: "输入你的问题，Enter 发送，Shift+Enter 换行…",
    send: "发送",
    stop: "停止生成",
    retry: "重试",
    streaming: "正在生成回复…",
    starting: "正在启动本机 ACP Agent…",
    cancelled: "已停止生成",
    reusedBadge: "复用会话",
    lazyIdleBadge: "按需懒启动",
    permissionTitle: "ACP 权限审批",
    permissionKinds: {
      read: "读取文件",
      write: "写入文件",
      execute: "执行命令",
    },
    permissionStatuses: {
      pending: "等待审批",
      autoAllowed: "已自动放行（工作区只读）",
      approved: "已允许",
      denied: "已拒绝",
      blockedSensitive: "已自动屏蔽敏感文件",
      cancelled: "已取消",
    },
    outsideWorkspaceWarning: "越界访问：目标位于当前工作区之外",
    highRiskWarning: "高危命令警告：可能对本机造成破坏性更改，请谨慎确认",
    sensitiveBlockedDetail: "命中敏感文件保护规则（.env / *secret* / *key*），已自动拦截。",
    allow: "允许本次",
    deny: "拒绝",
    fileChangedLabel: "ACP 已修改工作区文件",
    viewDiff: "查看修改 Diff",
    diffDialogTitle: "ACP 修改差异对照",
    diffBefore: "修改前",
    diffAfter: "修改后",
    openInEditor: "在编辑器中打开",
    newFileBefore: "（新文件）",
    selection: {
      ariaLabel: "划词快捷操作",
      explainConcept: "解释概念",
      explainCode: "解释代码",
      checkIssues: "查问题",
      diagnoseError: "诊断报错",
      ask: "提问",
    },
    quickPrompts: {
      explainConcept: "请解释这段概念，并结合当前章节说明它在实战中的作用。",
      explainCode: "请解释这段代码的作用与关键逻辑。",
      checkIssues: "请帮我检查这段代码的潜在问题或边界情况。",
      diagnoseError: "请帮我诊断这个报错的原因并给出排查方向。",
      checkFailure: "请帮我分析这条验收失败的原因与修复思路。",
      verificationPanel: "请结合当前验收结果帮我定位失败原因。",
      reflection: "我想和你聊聊这道课后思考题，请引导我深入思考。",
      portConflict: "终端提示本地端口冲突，请帮我排查占用原因与解决步骤。",
    },
    context: {
      quoteCardLabel: "引用上下文",
      dismissQuote: "移除引用卡片",
      sources: {
        manual: "手册选区",
        editor: "代码选区",
        terminal: "终端选区",
        checkFailure: "验收失败项",
        verificationPanel: "验收结果",
        reflection: "课后思考题",
        portConflict: "端口冲突",
      },
      chipsGroupLabel: "本轮上下文快照",
      dimensions: {
        chapter: "当前章节",
        activeFile: "活跃文件",
        terminalErrors: "终端报错",
        verification: "验收状态",
      },
      terminalErrorsChip: "终端报错（{count} 行）",
      verificationChip: "验收 {summary}",
      removeChip: "移除 {name} 上下文",
      previewChip: "预览 {name} 上下文",
      closePreview: "关闭上下文预览",
      restoreAll: "恢复默认上下文",
      tokenBudget: "~{used} / {max} tok",
      trimmedBadge: "已按 6k 预算裁剪",
      trimmedChipHint: "已按 6,000 tok 优先级预算裁剪",
      trimmedEmptyPreview: "为保障高优先级选区与最新报错尾在 6,000 tok 预算内完整送出，本维度内容已在本轮省略。",
      sensitiveFilteredBadge: "已屏蔽敏感文件",
      askAiAction: "问 AI",
      askAiReflection: "问 AI · 聊聊思考题",
      askAiCheckFailure: "问 AI 排查 {title}",
      askAiVerificationPanel: "问 AI 分析验收结果",
      preview: {
        chapterHeading: "当前章节（{chapterId}：{title}）",
        chapterKindLabel: "类型：{kind}",
        entryFileLabel: "入口文件：{path}",
        checksHeading: "验收项：",
        activeFileHeading: "活跃文件片段（{path}，{range}）",
        activeFileHeadingNoRange: "活跃文件片段（{path}）",
        terminalErrorsHeading: "终端报错尾（最近 {count} 行）",
        verificationHeading: "验收状态（章节：{chapterId}，进度：{state}）",
        completionStates: {
          not_started: "未开始",
          in_progress: "进行中",
          completed: "已完成",
        },
        checkPending: "待运行",
        checkDiffLine: "差异（{label}）：预期 {expected} | 实际 {actual}",
        failedTestLine: "失败用例：{name}",
        rawOutputHeading: "原始输出（{title}）：",
        truncatedNotice: "… [已按 6k 预算裁剪]",
        earlierOmittedNotice: "… [已省略更早的终端报错行]",
      },
    },
  },
  stores: {
    workspace: "工作区绑定",
    progress: "工作区进度",
    metrics: "工作区指标",
    tutorHistory: "助教对话历史",
    runtimePreferences: "运行时偏好",
    settings: "全局偏好",
    recents: "最近工作区",
    trust: "信任列表",
    activity: "学习活动记录",
    dataDir: "应用数据目录",
  },
  settings: {
    returnToWorkspace: "返回工作区",
    activeWorkspaceLabel: "当前工作区",
    categoriesLabel: "设置分类",
    tabs: {
      tutor: "ACP 助教",
      runtime: "四语言运行时",
      editor: "编辑器与桌面",
      privacy: "隐私与本地数据",
    },
    editor: {
      intro: "主题、强调色、代码字号、默认外部 IDE 与界面语言会即时同步到顶部栏、外观抽屉、编辑器与课程主页。",
      externalIdeLabel: "默认外部 IDE",
      externalIdeHint: "点击工作区「在 IDE 中打开」时默认使用的本地编辑器。",
      shortcutsHeading: "桌面快捷键",
      shortcutFocusMode: "折叠 / 展开左侧手册（专注模式）",
      shortcutSaveFile: "保存当前活跃文件",
      shortcutCloseOverlay: "关闭当前抽屉、弹窗或菜单",
    },
    privacy: {
      bannerTitle: "100% 本地优先 · 零远程遥测",
      bannerBody:
        "CodeLab Studio 不上报任何远程埋点或云端分析。所有设置、信任状态、助教会话历史与工作区统计指标仅保存在本机磁盘，且本地指标严格不包含源码、原始命令、文件路径、URL 或聊天内容。",
      zeroTelemetryBadge: "零远程遥测",
      trustHeading: "已信任的外部课程",
      trustHint: "内置课程包无需授信。撤销信任会立即锁定该外部课程的本地执行、验收与 ACP 助教权限。",
      trustEmpty: "当前没有已信任的外部本地课程或 Git 课程包。",
      trustKindLocal: "本地路径",
      trustKindGit: "Git 仓库",
      revokeTrust: "撤销信任",
      trustRevokedToast: "已撤销外部课程信任",
      activityHeading: "全局学习活动记录",
      activityHint: "跨工作区按本地日期统计首次完成的练习次数，仅保存在本机，用于首页热力图与连续学习天数。",
      activitySummary: "累计完成 {total} 题 · 连续 {streak} 天",
      clearActivityTitle: "清空学习活动记录",
      clearActivityHint: "将所有日期的完成记录与连续学习天数归零，不会影响代码文件或工作区内的练习进度。",
      clearActivityAction: "清空学习记录",
      clearActivityToast: "已清空全局学习活动记录",
      workspaceDataHeading: "当前工作区本地数据清理",
      workspaceDataHint: "以下操作仅作用于当前活跃工作区的 .codelab/ 元数据，不会删除你的代码文件。",
      noActiveWorkspaceHint: "打开一门课程并绑定本地工作区后，可在此清空助教历史或重置练习进度。",
      untrustedWorkspaceHint: "当前外部课程尚未授信，无法操作其工作区本地数据。",
      clearTutorTitle: "清空助教会话历史",
      clearTutorHint: "移除当前工作区的全部本地助教对话记录并重置本机 ACP 会话。",
      clearTutorAction: "一键清空对话历史",
      clearTutorToast: "已清空当前工作区的助教会话历史",
      resetProgressTitle: "重置练习学习进度",
      resetProgressHint: "清除当前工作区的练习完成记录、自查勾选与验收结果，保留全部代码文件。",
      resetProgressAction: "重置当前练习进度",
      resetProgressConfirm: "确认重置进度",
      resetProgressToast: "已重置当前工作区的练习进度",
      metricsHeading: "本地交互指标汇总",
      metricsHint: "仅记录结构化计数与枚举标签，按工作区原子持久化至本地文件。",
      metricsPathLabel: ".codelab/metrics.json",
      metricsRefresh: "刷新统计",
      metricsTotalLabel: "累计记录：{count} 条",
      metricsEmpty: "绑定本地工作区后将显示该工作区的 13 项本地交互指标计数。",
      metricsLoading: "正在读取本地指标…",
      metricLabels: {
        app_launched: "应用启动",
        course_opened: "打开课程",
        preflight_executed: "环境体检",
        runtime_installed: "托管运行时安装",
        cmd_block_clicked: "运行命令块",
        cmd_risk_modal_action: "高危命令确认/取消",
        cmd_finished: "命令执行结束",
        file_tree_open: "展开文件树",
        selection_ai_clicked: "划词 / 失败项问 AI",
        ai_mode_switched: "切换教学风格",
        acp_permission_decision: "ACP 权限审批决策",
        verify_chapter_clicked: "点击运行验收",
        chapter_marked_done: "练习标记完成",
      },
    },
  },
  errors: {
    COURSE_UNTRUSTED: "请先信任此课程，再打开工作区或启用本地操作。",
    NO_ACTIVE_WORKSPACE: "请先选择一个活动的工作区。",
    WORKSPACE_PATH_OUTSIDE_ROOT: "“{path}” 不在工作区可用路径内。",
    WORKSPACE_BOUND_TO_ANOTHER_COURSE: "此工作区已绑定到其他课程。",
    WORKSPACE_FILE_NOT_FOUND: "找不到 “{path}”。",
    WORKSPACE_FILE_EXISTS: "“{path}” 已存在。",
    WORKSPACE_FILE_READ_FAILED: "无法读取 “{path}”。",
    WORKSPACE_FILE_WRITE_FAILED: "无法写入 “{path}”。",
    WORKSPACE_FILE_NOT_TEXT: "“{path}” 必须是 2 MB 以内的文本文件。",
    WORKSPACE_WATCH_FAILED: "无法监听 “{path}” 中的文件变化。",
    WORKSPACE_STARTER_FAILED: "无法复制初始模板。请检查初始模板文件与工作区权限。",
    EXTERNAL_IDE_OPEN_FAILED: "无法打开 {ide}。请确认 IDE 已安装并可启动。",
    INVALID_CODE_FONT_SIZE: "代码字号必须在 {min}px 至 {max}px 之间。",
    INVALID_WORKSPACE_PATH: "工作区路径必须为有效的本地绝对路径。",
    INVALID_COURSE_METADATA: "课程标识与标题不能为空。",
    INVALID_PROGRESS_COUNT: "已完成练习数（{completed}）不能超过总数（{total}）。",
    INVALID_TRUST_SOURCE: "课程来源标识无效，请提供有效的绝对路径或 Git 仓库地址。",
    COURSE_NOT_FOUND: "未找到指定的课程：{source}",
    COURSE_PATH_INVALID: "课程路径无效或超出课程目录边界：{path}",
    COURSE_MARKDOWN_TOO_LARGE: "Markdown 文件超过 {maxMb} MB 上限，已拒绝加载。",
    COURSE_MARKDOWN_INVALID: "无法读取该 Markdown 文件，请确认其为有效的 UTF-8 文本。",
    COURSE_MANIFEST_INVALID:
      "课程包清单（codelab.json）缺失或格式无效，请检查必填字段与版本号。",
    COURSE_CHECKS_INVALID:
      "验收规则文件（.codelab-checks.json）格式无效，请检查字段与检查类型。",
    TEST_SUITE_ADAPTER_UNAVAILABLE:
      "测试套件 {checkId} 需要声明受支持的课程语言（Go / JS/TS / Python / Java）。",
    JAVA_TOOLCHAIN_UNAVAILABLE:
      "未找到可用的 JDK 21（javac / java）。请安装本机 JDK 21，或在环境自检中安装托管 Java 运行时。",
    JAVA_JUNIT_LAUNCHER_UNAVAILABLE:
      "未找到 JUnit 5 Console Launcher JAR。请在环境自检中安装托管 Java 运行时，或设置 CODELAB_JUNIT_JAR。",
    JAVA_SOURCES_NOT_FOUND:
      "当前工作区目录中未找到任何 .java 源文件。",
    GIT_COURSE_FETCH_FAILED: "无法获取 “{url}”。请检查 Git 是否已安装且仓库可以访问。",
    GIT_COURSE_CACHE_FAILED: "无法读写 Git 课程缓存。",
    NO_ACTIVE_GIT_COURSE: "请先打开 Git 课程包。",
    NO_ACTIVE_DRAFT: "请先打开课程包草稿。",
    INVALID_DRAFT_PATH: "请选择应用数据和当前工作区之外的课程包源目录。",
    DRAFT_DIRECTORY_NOT_EMPTY: "请选择空目录来创建课程包。",
    DRAFT_WRITE_FAILED: "无法创建课程包文件。",
    TRIAL_WORKSPACE_FAILED: "无法创建临时试跑工作区。",
    NO_ACTIVE_COURSE: "当前没有已打开的课程可供刷新。",
    STORAGE_READ_FAILED: "读取本地数据（{store}）失败，请检查目录权限后重试。",
    STORAGE_WRITE_FAILED: "保存本地数据（{store}）失败，请检查磁盘空间与写权限。",
    STORAGE_CORRUPTED: "检测到 {store} 配置文件损坏，已自动备份并恢复默认配置。",
    RUNTIME_TASK_START_FAILED: "无法启动运行时任务，请重试。",
    RUNTIME_PLATFORM_UNSUPPORTED: "当前平台没有可用的托管运行时。",
    RUNTIME_DOWNLOAD_FAILED: "运行时下载失败，请检查网络后重试。",
    RUNTIME_INTEGRITY_FAILED: "运行时校验失败，请重试下载。",
    RUNTIME_INSTALL_FAILED: "运行时安装失败，请检查磁盘空间与目录权限后重试。",
    VERIFICATION_BUSY: "验收正在运行，请等待当前验收结束。",
    CHECK_NOT_FOUND: "找不到此练习或验收项，请重新加载课程。",
    EXERCISE_COMPLETION_BLOCKED: "请先通过自动验收并勾选必选自查项。",
    DAEMON_PORT_CONFLICT: "端口 {port} 已被外部进程占用。请在外部停止该服务或更改课程端口后重试。",
    DAEMON_NOT_READY: "服务未就绪。请检查服务命令、端口与服务终端输出后重试。",
    EXECUTION_FAILED: "终端操作失败。",
    COMMAND_BLOCK_NOT_FOUND: "该命令块已不可用。请重新加载课程后重试。",
    COMMAND_CWD_INVALID: "工作目录「{path}」必须存在于当前工作区内。",
    COMMAND_SHELL_UNAVAILABLE: "找不到 {shell}。在 Windows 上，Git for Windows 提供 bash 和 sh。",
    TERMINAL_NOT_FOUND: "该终端已不可用。",
    ACP_COMMAND_INVALID: "ACP 启动命令为空或引号格式无效，请检查设置。",
    ACP_ADAPTER_NOT_FOUND: "未找到本机 ACP 可执行文件 “{command}”。请先安装对应适配器或修改启动命令。",
    ACP_AGENT_START_FAILED: "无法启动本机 ACP Agent 进程，请确认 CLI 已安装且命令可执行。",
    ACP_AUTH_REQUIRED: "该本机 ACP Agent 需要先完成提供方账号登录认证才能回复，请在终端登录后重试。",
    ACP_HANDSHAKE_FAILED: "ACP 握手超时或失败，请确认该命令支持 JSON-RPC 2.0 ACP 协议。",
    ACP_PROTOCOL_ERROR: "ACP 协议通信出错，请重试或重新配置 Agent。",
    ACP_PROCESS_EXITED: "ACP Agent 进程已意外退出，可点击重试重新连接。",
    TUTOR_PROMPT_EMPTY: "请输入要提问的内容。",
    TUTOR_BUSY: "助教正在生成回复，请等待完成或先停止当前生成。",
    TUTOR_PERMISSION_NOT_FOUND: "该权限审批请求已失效或已处理。",
    SHUTDOWN_FAILED: "退出回收部分后台资源时发生异常：{failures}",
    IPC_UNAVAILABLE: "桌面运行时连接不可用，请在 CodeLab Studio 桌面应用中打开。",
    UNEXPECTED_ERROR: "操作未能完成，请重试。",
  },
  relativeTime: {
    justNow: "刚刚",
    minutesAgo: "{n} 分钟前",
    hoursAgo: "{n} 小时前",
    daysAgo: "{n} 天前",
  },
  camp: {
    ariaLabel: "学习营地首页",
    navLabel: "首页导航",
    brandBackToOverview: "返回学习概览",
    quickFindButton: "快速查找",
    collapseSidebar: "收起侧栏",
    expandSidebar: "展开侧栏",
    importCourse: "导入课程",
    switchHomeThemeToDark: "切换首页为深色外观",
    switchHomeThemeToLight: "切换首页为浅色外观",
    views: {
      overview: "学习概览",
      catalog: "课程库",
      workspaces: "工作区",
    },
    sidebar: {
      recentHeading: "最近打开",
      recentEmpty: "暂无最近打开的工作区",
      newCourse: "新建课程",
      shortcuts: "键盘快捷键",
    },
    hero: {
      ariaLabel: "续学课程卡片",
      progressAriaLabel: "课程练习进度",
      segmentLabel: "练习 {index}",
      nextExerciseHint: "已完成 {completed} / {total} 节 · 下一节：练习 {next}",
      allCompletedHint: "全部 {total} 节练习已完成 · 可随时回顾",
      readyToStartHint: "共 {total} 节实战练习 · 本地离线即开即练",
      ctaContinue: "继续练习",
      ctaStart: "开始练习",
      ctaReview: "回顾练习",
      chaptersTrigger: "练习目录",
    },
    courses: {
      myCoursesHeading: "我的课程",
      catalogHeading: "全部课程",
      filterLabel: "筛选课程",
      statusFilterLabel: "按学习状态筛选",
      languageFilterLabel: "按编程语言筛选",
      filterAll: "全部",
      filterActive: "学习中",
      filterNew: "未开始",
      filterAllLanguages: "全部语言",
      builtinBadge: "内置",
      emptyFiltered: "当前筛选条件下暂无课程。",
    },
    activity: {
      heading: "学习记录",
      streakLabel: "连续学习",
      streakUnit: "天",
      totalLabel: "累计完成",
      totalUnit: "题",
      emptyTitle: "暂无完成记录",
      emptyHint: "完成任意一节练习验收后，这里会记录你的每日学习热力图。",
      heatmapAriaLabel: "最近 18 周学习记录热力图",
      dayTooltip: "{month}月{day}日 · 完成 {count} 题",
      monthLabel: "{month}月",
      hoverHint: "悬停或聚焦方格查看单日记录",
      legendLow: "少",
      legendHigh: "多",
    },
    workspaces: {
      heading: "本地工作区",
      emptyTitle: "暂无本地工作区记录",
      emptyHint: "打开课程并绑定本地目录后，所有历史工作区都会在这里完整列出。",
      progressCount: "{completed} / {total} 题",
    },
  },
  commandPalette: {
    title: "快速查找",
    chaptersTitle: "练习目录",
    coursesTitle: "切换课程",
    close: "关闭快速查找",
    placeholderHome: "搜索课程或本地工作区…",
    placeholderWorkbench: "搜索当前课程章节、工作区文件或切换课程…",
    placeholderChapters: "筛选当前课程章节…",
    placeholderCourses: "搜索并切换到其它课程…",
    emptyResults: "没有找到匹配项。",
    groups: {
      chapters: "当前课程章节",
      files: "工作区文件",
      courses: "课程",
      recents: "最近工作区",
      switchCourse: "切换课程",
    },
    currentChapterTag: "当前",
    guideChapterTag: "导读",
    exerciseChapterTag: "练习",
    resultsAriaLabel: "查找结果",
  },
  workshop: {
    topbarAriaLabel: "学习工坊顶栏",
    backHome: "返回首页",
    quickFind: "快速查找",
    chapterPickerTitle: "选择章节",
    switchWorkshopThemeToDark: "切换工坊为深色外观",
    switchWorkshopThemeToLight: "切换工坊为浅色外观",
    leftRailAriaLabel: "章节与文件栏",
    switchCourse: "切换课程",
    railModeAriaLabel: "切换左栏视图",
    railTabChapters: "章节",
    railTabFiles: "文件",
    chapterListAriaLabel: "课程章节列表",
    progressAriaLabel: "练习进度",
    chapterStates: {
      new: "未开始",
      current: "当前章节",
      running: "正在验收",
      passed: "已通过",
      failure: "验收未通过",
    },
    filesLockedHint: "选择并绑定本地工作区后，可在此浏览与新建工作区文件。",
    filesUntrustedHint: "请先信任当前外部课程来源，再绑定本地工作区浏览文件。",
    locateActiveFile: "定位当前文件",
    refreshFiles: "刷新文件树",
    leftSplitterAriaLabel: "调整左侧栏宽度",
    leftSplitterTitle: "拖拽调整左栏宽度，双击恢复默认",
    rightSplitterAriaLabel: "调整右侧栏宽度",
    rightSplitterTitle: "拖拽调整右栏宽度，双击恢复默认",
    rightTabsAriaLabel: "切换练习说明与 AI 助教",
    tabInstructions: "练习说明",
    tabTutor: "AI 助教",
    tutorStatusStreaming: "AI 助教正在回复",
    tutorStatusUnread: "有未读的助教回复",
    tutorStatusPermission: "有待审批的工具权限",
    gateAriaLabel: "工作区与课程准入引导",
    gateReadOnlyHint: "右侧练习说明已开放只读预览，完成确认后即可开始编辑与运行命令。",
    bottomPaneAriaLabel: "底部验收与终端面板",
    bottomTabsAriaLabel: "切换验收结果与终端",
    nextExercise: "下一题",
    selfChecksHeading: "自查清单",
    selfCheckPendingHint: "请先完成上方所有必选自查项，再点击「标记完成」。",
    selfCheckReadyHint: "必选自查项已就绪，点击「标记完成」记录本节完成进度。",
    checksUnboundHint: "绑定本地工作区后，即可运行验收并查看逐项结果。",
    checksUntrustedHint: "信任此外部课程来源并绑定工作区后，即可运行验收。",
    terminalLockedHint: "信任课程并绑定本地工作区后，即可打开交互式终端与常驻服务。",
    guideNoChecksHint: "本节为导读章节，无自动化验收项。",
    manualExerciseHint: "完成本节练习后，可点击上方「标记完成」记录进度。",
    daemonRunningIndicator: "常驻服务运行中",
    daemonStaleIndicator: "源码已保存更新，常驻服务需要重启",
    daemonStaleShort: "待重启",
    daemonStaleNotice: "代码已在服务启动后保存，建议重启常驻服务以运行最新改动。",
  },
  shortcutsModal: {
    title: "键盘快捷键",
    close: "关闭快捷键说明",
    quickFind: "全局快速查找",
    focusMode: "切换专注模式",
    saveFile: "保存当前文件",
    runChecks: "运行当前练习验收",
    closeOverlay: "关闭弹窗或浮层",
  },
};
