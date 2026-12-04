/**
 * Curated catalog of AI tools used to classify shadow-AI usage from two
 * signal sources:
 *   - endpoint  → installed-app display names / bundle ids (device agent)
 *   - oauth     → third-party app client ids / publisher domains (Workspace/Entra)
 *
 * Hand-maintained, like the CVE cpe-map. Keys are stable catalog ids stored on
 * ShadowAiSignal.toolKey. `riskHint` seeds the AI-system risk classification
 * when a tool is sanctioned into the registry (the existing classification task
 * can still override it).
 *
 * To add a tool: add an entry with at least one matcher for each source you
 * want it detected from. Endpoint matchers are matched against the normalised
 * (lowercased, .app-stripped) app name and the bundle id prefix; OAuth matchers
 * against the granted app's client id and the publisher/app domain.
 */

export type AiToolCategory =
  | 'assistant'
  | 'coding'
  | 'image'
  | 'audio'
  | 'writing'
  | 'meeting'
  | 'search'
  | 'local_runtime'
  | 'other';

export type AiProviderTypeHint = 'third_party' | 'open_source';
export type AiRiskHint = 'high_risk' | 'limited_risk' | 'minimal_risk';

export interface AiToolDef {
  key: string;
  label: string;
  vendor: string;
  category: AiToolCategory;
  providerTypeHint: AiProviderTypeHint;
  riskHint: AiRiskHint;
  /** Endpoint: normalised installed-app names that identify this tool. */
  appNames?: string[];
  /** Endpoint: bundle-id prefixes (macOS) that identify this tool. */
  bundleIdPrefixes?: string[];
  /** OAuth: third-party app client ids (Google/Microsoft) for this tool. */
  oauthClientIds?: string[];
  /** OAuth: publisher / app domains for this tool. */
  oauthDomains?: string[];
  /** Browser extension: Chrome Web Store / store extension ids for this tool. */
  extensionIds?: string[];
}

export const AI_TOOLS: AiToolDef[] = [
  {
    key: 'openai-chatgpt',
    label: 'ChatGPT',
    vendor: 'OpenAI',
    category: 'assistant',
    providerTypeHint: 'third_party',
    riskHint: 'limited_risk',
    appNames: ['chatgpt', 'chatgpt desktop'],
    bundleIdPrefixes: ['com.openai.chat'],
    oauthDomains: ['openai.com', 'chat.openai.com', 'chatgpt.com'],
  },
  {
    key: 'anthropic-claude',
    label: 'Claude',
    vendor: 'Anthropic',
    category: 'assistant',
    providerTypeHint: 'third_party',
    riskHint: 'limited_risk',
    appNames: ['claude'],
    bundleIdPrefixes: ['com.anthropic.claudefordesktop', 'com.anthropic.claude'],
    oauthDomains: ['anthropic.com', 'claude.ai'],
  },
  {
    key: 'github-copilot',
    label: 'GitHub Copilot',
    vendor: 'GitHub / Microsoft',
    category: 'coding',
    providerTypeHint: 'third_party',
    riskHint: 'limited_risk',
    // No bare 'copilot' (ambiguous with Microsoft Copilot) and no bare
    // 'github.com' OAuth domain (most GitHub grants aren't Copilot) — match
    // on the specific app name; add a Copilot-specific OAuth signal when the
    // OAuth source is built.
    appNames: ['github copilot'],
  },
  {
    key: 'cursor',
    label: 'Cursor',
    vendor: 'Anysphere',
    category: 'coding',
    providerTypeHint: 'third_party',
    riskHint: 'limited_risk',
    appNames: ['cursor'],
    bundleIdPrefixes: ['com.todesktop.230313mzl4w4u92'], // Cursor's ToDesktop id
    oauthDomains: ['cursor.com', 'cursor.sh'],
  },
  {
    key: 'google-gemini',
    label: 'Google Gemini',
    vendor: 'Google',
    category: 'assistant',
    providerTypeHint: 'third_party',
    riskHint: 'limited_risk',
    appNames: ['gemini', 'google gemini'],
    oauthDomains: ['gemini.google.com', 'bard.google.com'],
  },
  {
    key: 'microsoft-copilot',
    label: 'Microsoft Copilot',
    vendor: 'Microsoft',
    category: 'assistant',
    providerTypeHint: 'third_party',
    riskHint: 'limited_risk',
    appNames: ['microsoft copilot'],
    oauthDomains: ['copilot.microsoft.com'],
  },
  {
    key: 'perplexity',
    label: 'Perplexity',
    vendor: 'Perplexity AI',
    category: 'search',
    providerTypeHint: 'third_party',
    riskHint: 'limited_risk',
    appNames: ['perplexity'],
    bundleIdPrefixes: ['ai.perplexity'],
    oauthDomains: ['perplexity.ai'],
  },
  {
    key: 'notion-ai',
    label: 'Notion AI',
    vendor: 'Notion Labs',
    category: 'writing',
    providerTypeHint: 'third_party',
    riskHint: 'limited_risk',
    oauthDomains: ['notion.so', 'notion.com'],
  },
  {
    key: 'grammarly',
    label: 'Grammarly',
    vendor: 'Grammarly',
    category: 'writing',
    providerTypeHint: 'third_party',
    riskHint: 'limited_risk',
    appNames: ['grammarly', 'grammarly desktop'],
    oauthDomains: ['grammarly.com'],
    // Grammarly: Grammarly for Chrome / Edge add-on.
    extensionIds: ['kbfnbcaeplbcioakkpcpgfkobkghlhen'],
    // Verified against a real install: the Safari extension registers as
    // com.grammarly.safari.extension.web, and the desktop app under the same
    // reverse-DNS root. Store ids never match a Safari extension.
    bundleIdPrefixes: ['com.grammarly.'],
  },
  {
    key: 'otter-ai',
    label: 'Otter.ai',
    vendor: 'Otter.ai',
    category: 'meeting',
    providerTypeHint: 'third_party',
    riskHint: 'limited_risk',
    oauthDomains: ['otter.ai'],
  },
  {
    key: 'fireflies-ai',
    label: 'Fireflies.ai',
    vendor: 'Fireflies',
    category: 'meeting',
    providerTypeHint: 'third_party',
    riskHint: 'limited_risk',
    oauthDomains: ['fireflies.ai'],
  },
  {
    key: 'ollama',
    label: 'Ollama',
    vendor: 'Ollama (local)',
    category: 'local_runtime',
    providerTypeHint: 'open_source',
    riskHint: 'minimal_risk',
    appNames: ['ollama'],
    bundleIdPrefixes: ['com.electron.ollama', 'ai.ollama'],
  },
  {
    key: 'lm-studio',
    label: 'LM Studio',
    vendor: 'LM Studio (local)',
    category: 'local_runtime',
    providerTypeHint: 'open_source',
    riskHint: 'minimal_risk',
    appNames: ['lm studio'],
    bundleIdPrefixes: ['ai.lmstudio'],
  },
];

const norm = (s: string): string => s.toLowerCase().replace(/\.app$/, '').trim();

/**
 * Windows registry DisplayNames carry noise macOS app names don't —
 * install-scope and arch suffixes like "Cursor (User)", "Ollama (64-bit)",
 * "GitHub Copilot (x64)". Strip a single trailing parenthetical so those
 * still match the catalog's clean names.
 */
const normLoose = (s: string): string =>
  norm(s).replace(/\s*\([^)]*\)\s*$/, '').trim();

/** Match an installed app (endpoint source) to a catalog tool, or null. */
export function matchEndpointApp(
  appName: string,
  bundleId?: string | null,
): AiToolDef | null {
  const n = norm(appName);
  const loose = normLoose(appName);
  const b = bundleId?.toLowerCase().trim() ?? '';
  for (const tool of AI_TOOLS) {
    if (tool.appNames?.includes(n) || (loose !== n && tool.appNames?.includes(loose))) {
      return tool;
    }
    if (b && tool.bundleIdPrefixes?.some((p) => b.startsWith(p.toLowerCase()))) {
      return tool;
    }
  }
  return null;
}

/** Match an OAuth-granted app (oauth source) to a catalog tool, or null. */
export function matchOauthApp(input: {
  clientId?: string | null;
  appDomain?: string | null;
  displayName?: string | null;
}): AiToolDef | null {
  const clientId = input.clientId?.trim() ?? '';
  const domain = input.appDomain?.toLowerCase().trim() ?? '';
  const name = input.displayName ? norm(input.displayName) : '';
  for (const tool of AI_TOOLS) {
    if (clientId && tool.oauthClientIds?.includes(clientId)) return tool;
    if (domain && tool.oauthDomains?.some((d) => domain === d || domain.endsWith(`.${d}`))) {
      return tool;
    }
    if (name && tool.appNames?.includes(name)) return tool;
  }
  return null;
}

/**
 * Match an installed browser extension (endpoint source) to a catalog tool.
 * Extension display names are longer than app names ("Grammarly for Chrome",
 * "ChatGPT Sidebar", "Monica - ChatGPT AI"), so beyond store-id + exact-name
 * we also match when a catalog appName appears as a whole-word token in the
 * normalised extension name. AI brand tokens (chatgpt/claude/grammarly/…) are
 * distinctive enough that word-boundary matching is low false-positive.
 *
 * `extensionIds` holds Chrome Web Store ids, which a Safari extension can never
 * carry — Safari identifies extensions by reverse-DNS bundle id
 * ("com.grammarly.safari.extension.web"). So Safari also matches on
 * bundleIdPrefixes, the same field the native-app matcher uses. Without it,
 * Safari matching would rest entirely on the host app's name containing the
 * tool's name, which is luck rather than design.
 */
export function matchBrowserExtension(input: {
  extensionId?: string | null;
  name?: string | null;
}): AiToolDef | null {
  const id = input.extensionId?.trim() ?? '';
  const idLower = id.toLowerCase();
  const n = input.name ? norm(input.name) : '';
  const tokens = new Set(n.split(/[^a-z0-9]+/).filter(Boolean));
  for (const tool of AI_TOOLS) {
    if (id && tool.extensionIds?.includes(id)) return tool;
    // Safari: the "extension id" is a bundle id, so prefix-match it.
    if (
      idLower &&
      tool.bundleIdPrefixes?.some((p) => idLower.startsWith(p.toLowerCase()))
    ) {
      return tool;
    }
    if (!n) continue;
    for (const appName of tool.appNames ?? []) {
      if (appName === n) return tool;
      // Whole-word token match: "chatgpt" in "chatgpt sidebar", but not a
      // substring of an unrelated word.
      if (!appName.includes(' ') && tokens.has(appName)) return tool;
    }
  }
  return null;
}

export function getAiTool(key: string): AiToolDef | undefined {
  return AI_TOOLS.find((t) => t.key === key);
}
