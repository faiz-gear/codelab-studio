import {
  ACCENT_PRESETS,
  DEFAULT_SETTINGS,
  EXTERNAL_IDES,
  type AccentPreset,
  type ExternalIde,
  type GlobalSettings,
  type Locale,
  type ThemeMode,
} from "../core/contracts";

export const APPEARANCE_CACHE_KEY = "codelab.appearance.v1";

export type AppSurface = "camp" | "workshop";

export const ACCENT_SWATCH_COLOR: Record<AccentPreset, string> = {
  neutral: "#525252",
  violet: "#6836f5",
  blue: "#0562ef",
  green: "#077e53",
  amber: "#9c5b00",
  orange: "#b84900",
  coral: "#c5342b",
  rose: "#bc2470",
};

const VALID_THEMES = new Set<ThemeMode>(["light", "dark"]);
const VALID_ACCENTS = new Set<AccentPreset>(ACCENT_PRESETS);
const VALID_LOCALES = new Set<Locale>(["zh-CN", "en-US"]);
const VALID_IDES = new Set<ExternalIde>(EXTERNAL_IDES.map((ide) => ide.id));

export function computeCodeLineHeight(size: number): number {
  return Math.round(size + 8.5);
}

export function resolveSurfaceTheme(
  surface: AppSurface,
  settings: Pick<GlobalSettings, "homeTheme" | "workbenchTheme">
): ThemeMode {
  return surface === "workshop" ? settings.workbenchTheme : settings.homeTheme;
}

export function applySurfaceToDocument(
  surface: AppSurface,
  settings: Pick<GlobalSettings, "homeTheme" | "workbenchTheme">
): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.surface = surface;
  root.dataset.surfaceTheme = resolveSurfaceTheme(surface, settings);
}

export function readCachedSettings(): GlobalSettings {
  if (typeof window === "undefined") return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(APPEARANCE_CACHE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GlobalSettings> | null;
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_SETTINGS };

    const validLegacyTheme =
      parsed.theme && VALID_THEMES.has(parsed.theme) ? parsed.theme : null;
    const validHomeTheme =
      parsed.homeTheme && VALID_THEMES.has(parsed.homeTheme)
        ? parsed.homeTheme
        : null;
    const homeTheme =
      validHomeTheme ?? validLegacyTheme ?? DEFAULT_SETTINGS.homeTheme;
    const workbenchTheme =
      parsed.workbenchTheme && VALID_THEMES.has(parsed.workbenchTheme)
        ? parsed.workbenchTheme
        : DEFAULT_SETTINGS.workbenchTheme;
    const theme = validLegacyTheme ?? homeTheme;
    const accent =
      parsed.accent && VALID_ACCENTS.has(parsed.accent)
        ? parsed.accent
        : DEFAULT_SETTINGS.accent;
    const codeFontSize =
      typeof parsed.codeFontSize === "number" &&
      Number.isFinite(parsed.codeFontSize) &&
      parsed.codeFontSize >= 11 &&
      parsed.codeFontSize <= 20
        ? parsed.codeFontSize
        : DEFAULT_SETTINGS.codeFontSize;
    const locale =
      parsed.locale && VALID_LOCALES.has(parsed.locale)
        ? parsed.locale
        : DEFAULT_SETTINGS.locale;
    const preferredIde =
      parsed.preferredIde && VALID_IDES.has(parsed.preferredIde)
        ? parsed.preferredIde
        : DEFAULT_SETTINGS.preferredIde;

    return {
      theme,
      accent,
      homeTheme,
      workbenchTheme,
      codeFontSize,
      locale,
      preferredIde,
      tutor: { ...DEFAULT_SETTINGS.tutor },
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function applySettingsToDocument(
  settings: GlobalSettings,
  options: { disableTransitions?: boolean; surface?: AppSurface } = {}
): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const surface: AppSurface =
    options.surface ??
    (root.dataset.surface === "workshop" ? "workshop" : "camp");
  const surfaceTheme = resolveSurfaceTheme(surface, settings);
  const themeChanged =
    root.dataset.theme !== settings.theme ||
    root.dataset.homeTheme !== settings.homeTheme ||
    root.dataset.workbenchTheme !== settings.workbenchTheme ||
    root.dataset.surfaceTheme !== surfaceTheme;

  if (options.disableTransitions && themeChanged) {
    root.dataset.themeSwitching = "true";
  }

  root.dataset.theme = settings.theme;
  root.dataset.accent = settings.accent;
  root.dataset.homeTheme = settings.homeTheme;
  root.dataset.workbenchTheme = settings.workbenchTheme;
  root.dataset.surface = surface;
  root.dataset.surfaceTheme = surfaceTheme;
  root.lang = settings.locale;
  root.style.setProperty("--code-size", `${settings.codeFontSize}px`);
  root.style.setProperty(
    "--code-lh",
    `${computeCodeLineHeight(settings.codeFontSize)}px`
  );

  if (options.disableTransitions && themeChanged) {
    void root.offsetHeight;
    requestAnimationFrame(() => {
      delete root.dataset.themeSwitching;
    });
  }

  try {
    window.localStorage.setItem(
      APPEARANCE_CACHE_KEY,
      JSON.stringify({
        theme: settings.theme,
        accent: settings.accent,
        homeTheme: settings.homeTheme,
        workbenchTheme: settings.workbenchTheme,
        codeFontSize: settings.codeFontSize,
        locale: settings.locale,
        preferredIde: settings.preferredIde,
      })
    );
  } catch {
    // Ignore restricted storage environments.
  }
}

export function buildThemeConfigSnippet(settings: GlobalSettings): string {
  const lineHeight = computeCodeLineHeight(settings.codeFontSize);
  return [
    `/* CodeLab Studio · Arc UI v3.2 Theme Configuration */`,
    `<html lang="${settings.locale}" data-theme="${settings.theme}" data-accent="${settings.accent}">`,
    `:root {`,
    `  --code-size: ${settings.codeFontSize}px;`,
    `  --code-lh: ${lineHeight}px;`,
    `}`,
  ].join("\n");
}
