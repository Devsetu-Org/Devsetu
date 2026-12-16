/**
 * Software Engineer coding labs (HTTP & APIs, …).
 * Spark DE–shaped chrome: brief + Monaco editor + Submit + Progress/Logs/Test cases.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ActiveSession, ChallengeFull, ChallengePublic } from '../types/domain';
import { useAppState } from '../context/AppStateContext';
import { canStartLabs } from '../services/authApi';
import { fetchChallenge, fetchChallengeSolution } from '../services/challengeApi';
import {
  fetchCodeLabStarter,
  runCodeLabJob,
  type CodeLabJobRecord,
} from '../services/codeLabApi';
import {
  startCodeLabLsp,
  stopCodeLabLsp,
  syncCodeLabLsp,
} from '../services/codeLabLspApi';
import {
  fetchChallengeK8sSubmissions,
  type K8sSubmissionRecord,
} from '../services/workspaceApi';
import {
  casesFromJob,
  codeLabActivePhaseId,
  formatCodeLabStepDuration,
  phasesFromJob,
} from '../utils/codeLabProgress';
import { readSavedFiles, workspaceFilesKeys } from '../utils/workspaceFiles';
import {
  codeLabCarryNote,
  mergeCarriedFiles,
  planCodeLabCarry,
  resolveEarlierCodeLabSteps,
  type CodeLabCarryPlan,
} from '../utils/codeLabCarry';
import { removeMigrating, writeMigrating } from '../utils/storageMigrate';
import { useIsNarrowUi } from '../hooks/useMediaQuery';
import { useCodeLabZubanLsp } from '../hooks/useCodeLabZubanLsp';
import BriefBackButton from './BriefBackButton';
import ConfirmDialog from './ConfirmDialog';
import LabFirstTour from './LabFirstTour';
import OpenApiSpecPanel from './OpenApiSpecPanel';
import ProblemStatement, {
  challengeHasSchemaTab,
  challengeHasErmTab,
  type ProblemStatementTab,
} from './ProblemStatement';
import SolutionGateModal, { hasAcknowledgedSolution } from './SolutionGateModal';
import SparkProjectEditor from './SparkProjectEditor';
import { findOpenApiPath } from '../utils/openApiSpec';
import WorkspaceMobileSwitcher, { type WorkspaceMobilePane } from './WorkspaceMobileSwitcher';
import SparkInvestigationForm, {
  investigationComplete,
  pruneInvestigation,
  loadInvestigation,
  saveInvestigation,
  sparkInvestigation,
} from './SparkInvestigationForm';
import { IconInvestigation, IconPen, IconPython, IconReset } from './ChromeIcons';
import type { LabTourStepId } from '../constants/labTour';
import type { SparkProjectFiles } from '../fixtures/dailyProductSalesL1';

const BRIEF_RATIO = 0.5;
const BRIEF_MIN = 280;
const BRIEF_MAX_RATIO = 0.65;

type CodeLabSubmission = K8sSubmissionRecord & { pending?: boolean };

function submissionStamp(at: number | null): string {
  if (!at) return '';
  return new Date(at).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function submissionShortId(id: string): string {
  return id.replace(/-/g, '').slice(0, 8);
}

function languageStorageKey(challengeId: string): string {
  return `code-lab.lang.${challengeId}`;
}

function readSavedLanguage(challengeId: string): string | null {
  if (!challengeId || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(languageStorageKey(challengeId));
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

function persistLanguage(challengeId: string, language: string): void {
  if (!challengeId || !language) return;
  try {
    window.localStorage.setItem(languageStorageKey(challengeId), language);
  } catch {
    /* quota */
  }
}

function clampBriefWidth(px: number, shellWidth: number): number {
  const max = Math.floor(shellWidth * BRIEF_MAX_RATIO);
  return Math.min(max, Math.max(BRIEF_MIN, Math.round(px)));
}

function withoutRunnerOnlyFiles(files: Record<string, string>): Record<string, string> {
  const next = { ...files };
  delete next.LANGUAGE;
  return next;
}

function loadSaved(persistId: string, starter: Record<string, string>): Record<string, string> {
  const saved = readSavedFiles(persistId);
  if (!saved) return withoutRunnerOnlyFiles({ ...starter });
  // Pack reshape (e.g. store.py monolith → Ch1 db/stops/trips tree): starter
  // gained paths the browser never saved. Keep old edits and you get
  // `import store` with no store.py — red LSP markers everywhere. Drop the
  // stale save and plant fresh.
  const starterPaths = Object.keys(starter);
  const savedMissingStarterPath = starterPaths.some((p) => !(p in saved));
  if (savedMissingStarterPath) {
    return withoutRunnerOnlyFiles({ ...starter });
  }
  // Same reshape, content form: a prior visit already merged new paths into
  // localStorage but kept the old monolith `main.py` (`import store`). After
  // store.py is gone, Submit dies on service_health (ModuleNotFoundError)
  // even when places.py is the reference solution.
  const starterHasDb = starterPaths.some((p) => /(^|\/)db\.py$/.test(p));
  const starterHasStore = starterPaths.some((p) => /(^|\/)store\.py$/.test(p));
  if (starterHasDb && !starterHasStore) {
    const staleMonolithMain = Object.entries(saved).some(
      ([filePath, source]) =>
        /(^|\/)main\.py$/.test(filePath) && /\bimport\s+store\b/.test(source),
    );
    if (staleMonolithMain) {
      return withoutRunnerOnlyFiles({ ...starter });
    }
  }
  // api-02/api-06 places catalog: starter plants offset paging in places.py;
  // an older save that still returns the unpaged whole list would skip the bridge.
  const starterPlaces = starterPaths.find((p) => /(^|\/)places\.py$/.test(p));
  if (starterPlaces && starterPlaces in saved) {
    const starterSrc = starter[starterPlaces] || '';
    const savedSrc = saved[starterPlaces] || '';
    const starterHasOffsetPlant =
      /query_params\.get\(\s*["']page["']/.test(starterSrc)
      && /["']page["']\s*:\s*page/.test(starterSrc);
    const savedIsUnpagedWholeList =
      /return\s*\{\s*["']items["']\s*:\s*items\s*\}/.test(savedSrc)
      && !/next_cursor/.test(savedSrc)
      && !/query_params\.get\(\s*["']page["']/.test(savedSrc);
    if (starterHasOffsetPlant && savedIsUnpagedWholeList) {
      return withoutRunnerOnlyFiles({ ...starter });
    }
  }
  // Keep edits only for paths that still exist in the planted starter. Orphan
  // trees from older pack shapes (e.g. scoring-service → streakbuddy) are dropped.
  const merged: Record<string, string> = { ...starter };
  for (const [filePath, source] of Object.entries(saved)) {
    if (filePath in starter) merged[filePath] = source;
  }
  return withoutRunnerOnlyFiles(merged);
}

function persistFiles(persistId: string, files: Record<string, string>): void {
  try {
    const cleaned = withoutRunnerOnlyFiles(files);
    const { next, legacy } = workspaceFilesKeys(persistId);
    writeMigrating(window.localStorage, next, legacy, JSON.stringify(cleaned));
  } catch {
    /* quota */
  }
}

export function isCodeLabChallenge(
  challenge: ChallengePublic | ChallengeFull | null | undefined,
): boolean {
  return (challenge?.sandboxType || '') === 'code-lab';
}

export interface CodeLabWorkspaceProps {
  challenge: ChallengePublic | ChallengeFull | null;
  session: ActiveSession;
}

type DrawerTab = 'progress' | 'logs' | 'tests';
type MainTab = 'editor' | 'investigation';

/** HTTP & APIs + Databases: never open the editor without a live language server. */
function codeLabRequiresLsp(challenge: ChallengePublic | ChallengeFull | null): boolean {
  if (!challenge) return false;
  const category = String(challenge.category || '');
  if (category === 'http-apis' || category === 'databases') return true;
  const tags = Array.isArray(challenge.tags) ? challenge.tags : [];
  return tags.includes('http-apis') || tags.includes('databases');
}

function investigationFiles(answers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  Object.entries(answers).forEach(([key, value]) => {
    const safe = String(key).replace(/[^A-Za-z0-9._-]/g, '_');
    let body = String(value ?? '');
    if (body.length > 0 && !body.endsWith('\n')) body += '\n';
    out[`answers/${safe}`] = body;
  });
  return out;
}

const CODE_LAB_BOOT_PHASES = [
  'Loading your project',
  'Starting the language server',
  'Opening the editor',
] as const;
const COLD_START_NOTE = 'Cold start of VMs might take 1–2 min';

type CodeLabBootStepState = 'done' | 'current' | 'upcoming' | 'skipped' | 'failed';

function CodeLabBootMark({ state }: { state: CodeLabBootStepState }): JSX.Element {
  if (state === 'done') {
    return (
      <span className="k8s-lab-boot-mark is-done" aria-hidden="true">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M2.2 6.15 4.7 8.55 9.8 3.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  if (state === 'failed') {
    return (
      <span className="k8s-lab-boot-mark is-failed" aria-hidden="true">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M3 3l6 6M9 3 3 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </span>
    );
  }
  return <span className={`k8s-lab-boot-mark is-${state}`} aria-hidden="true" />;
}

function CodeLabBootLog({
  currentIndex,
  skipLanguageServer,
  failedIndex,
  failMessage,
}: {
  currentIndex: number;
  skipLanguageServer: boolean;
  failedIndex: number | null;
  failMessage: string | null;
}): JSX.Element {
  return (
    <div className="k8s-lab-boot">
      <strong>Starting your workspace</strong>
      <ol className="k8s-lab-boot-log">
        {CODE_LAB_BOOT_PHASES.map((step, index) => {
          const skipped = skipLanguageServer && step === 'Starting the language server';
          let state: CodeLabBootStepState = 'upcoming';
          if (failedIndex != null) {
            if (index === failedIndex) state = 'failed';
            else if (index < failedIndex) state = 'done';
            else state = 'upcoming';
          } else if (skipped) {
            state = currentIndex > index ? 'skipped' : 'upcoming';
          } else if (currentIndex < 0) {
            state = 'upcoming';
          } else if (index === currentIndex) {
            state = 'current';
          } else if (index < currentIndex) {
            state = 'done';
          }
          return (
            <li key={step} className={`is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
              <CodeLabBootMark state={state} />
              <span>
                {step}
                {state === 'skipped' ? <em className="k8s-lab-boot-skip">Skipped</em> : null}
                {step === 'Starting the language server' && !skipped ? (
                  <em className="k8s-lab-boot-aside">{COLD_START_NOTE}</em>
                ) : null}
              </span>
            </li>
          );
        })}
      </ol>
      {failMessage ? <p className="k8s-lab-boot-fail">{failMessage}</p> : null}
    </div>
  );
}

export default function CodeLabWorkspace({
  challenge,
  session,
}: CodeLabWorkspaceProps): JSX.Element {
  const { challenges, currentUser, onBackToLibrary, onSelectChallenge, onRequestLogin, refreshChallenges } = useAppState();
  const startLocked = !canStartLabs(currentUser);
  const challengeId = challenge?.id || '';
  const notStarted = Boolean(session.notStarted);
  const bootSeq = session.bootSeq || 0;
  const solvedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const entry of challenges) {
      if (entry.solved) ids.add(entry.id);
    }
    return ids;
  }, [challenges]);

  const [briefChallenge, setBriefChallenge] = useState(challenge);
  const [briefTab, setBriefTab] = useState<ProblemStatementTab>('description');
  const [briefCollapsed, setBriefCollapsed] = useState(false);
  const investigationSpec = sparkInvestigation(challengeId);
  const investigationLab = investigationSpec != null;
  const investigationPrimary = Boolean(investigationSpec?.primary);
  const requiresLsp = codeLabRequiresLsp(challenge);
  const [mainTab, setMainTab] = useState<MainTab>(() =>
    investigationSpec?.primary ? 'investigation' : 'editor',
  );
  const [investigation, setInvestigation] = useState<Record<string, string>>(() =>
    loadInvestigation(challengeId),
  );
  const investigationLoaded = useRef('');
  const showSchemaTab = challengeHasSchemaTab(briefChallenge || challenge);
  const showErmTab = challengeHasErmTab(briefChallenge || challenge);
  const [briefWidth, setBriefWidth] = useState(() =>
    typeof window !== 'undefined'
      ? clampBriefWidth(window.innerWidth * BRIEF_RATIO, window.innerWidth)
      : 560,
  );
  const isNarrow = useIsNarrowUi();
  const [mobilePane, setMobilePane] = useState<WorkspaceMobilePane>('brief');

  const [files, setFiles] = useState<SparkProjectFiles>({});
  const openApiPath = useMemo(() => findOpenApiPath(files), [files]);
  const showApiSpecTab = Boolean(openApiPath && files[openApiPath]);
  const [entryFile, setEntryFile] = useState('streakbuddy/main.py');
  const [readOnlyFiles, setReadOnlyFiles] = useState<string[]>([]);
  const [language, setLanguage] = useState(() => readSavedLanguage(challengeId) || 'python');
  const blockedEarlier = useMemo(() => {
    if (!challengeId || challenges.length === 0) return [];
    return resolveEarlierCodeLabSteps(challengeId, language || 'python')
      .filter((step) => !solvedIds.has(step.challengeId));
  }, [challengeId, challenges.length, language, solvedIds]);
  const [carryGate, setCarryGate] = useState<CodeLabCarryPlan | null>(null);
  const [carryNote, setCarryNote] = useState<string | null>(null);
  const [starterError, setStarterError] = useState<string | null>(null);
  const [loadingStarter, setLoadingStarter] = useState(false);
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [bootIndex, setBootIndex] = useState(-1);
  const [bootSkipLsp, setBootSkipLsp] = useState(false);
  const [bootFailedIndex, setBootFailedIndex] = useState<number | null>(null);
  const [bootFailMessage, setBootFailMessage] = useState<string | null>(null);
  const [lspWanted, setLspWanted] = useState(false);
  const [lspPodReady, setLspPodReady] = useState(false);
  const lspPodReadyRef = useRef(false);
  lspPodReadyRef.current = lspPodReady;
  const [activeEditorPath, setActiveEditorPath] = useState('');

  const persistId = challengeId
    ? `code-lab.${challengeId}.${language || 'pending'}`
    : 'code-lab.unknown';

  const lspLive = lspWanted && lspPodReady && language === 'python';
  const {
    bindEditor,
    notifyFileChange,
    dispose: disposeLspClient,
  } = useCodeLabZubanLsp({
    challengeId,
    enabled: lspLive,
    files,
    activePath: activeEditorPath || entryFile,
  });

  const [job, setJob] = useState<CodeLabJobRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('progress');
  const [submissions, setSubmissions] = useState<CodeLabSubmission[]>([]);
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const jobIdRef = useRef<string | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);
  const lspSyncTimerRef = useRef<number | null>(null);
  const filesRef = useRef(files);
  filesRef.current = files;
  const bootFilesRef = useRef<Record<string, string>>({});

  const [solutionGateOpen, setSolutionGateOpen] = useState(false);
  const [solutionFiles, setSolutionFiles] = useState<Record<string, string> | null>(null);
  const [solutionEntrypoint, setSolutionEntrypoint] = useState<string | null>(null);
  const [solutionLoading, setSolutionLoading] = useState(false);
  const [solutionError, setSolutionError] = useState<string | null>(null);

  useEffect(() => {
    if (!investigationLab || !challengeId) return;
    if (investigationLoaded.current !== challengeId) {
      investigationLoaded.current = challengeId;
      setInvestigation(loadInvestigation(challengeId));
      setMainTab(sparkInvestigation(challengeId)?.primary ? 'investigation' : 'editor');
    }
  }, [investigationLab, challengeId]);

  useEffect(() => {
    if (!investigationLab || !challengeId) return;
    saveInvestigation(challengeId, investigation);
  }, [investigationLab, challengeId, investigation]);

  const loadStarter = useCallback(async (opts?: {
    reset?: boolean;
  }): Promise<{
    lspAvailable: boolean;
    language: string;
    files: Record<string, string>;
    /** Earlier lab is not accepted yet, so the editor stays behind the gate. */
    gated: boolean;
  } | null> => {
    if (!challengeId) return null;
    setLoadingStarter(true);
    setStarterError(null);
    try {
      // Language picker removed — always pack defaultLanguage (Python for Databases).
      const starter = await fetchCodeLabStarter(challengeId, null);
      const lang = starter.language || starter.defaultLanguage || 'python';
      setLanguage(lang);
      persistLanguage(challengeId, lang);
      const available = Boolean(starter.lspAvailable) && lang === 'python';
      if (!available) {
        setLspWanted(false);
        setLspPodReady(false);
      }
      const scopedPersist = `code-lab.${challengeId}.${lang}`;
      const planted = withoutRunnerOnlyFiles({ ...starter.files });
      if (opts?.reset) {
        try {
          const { next, legacy } = workspaceFilesKeys(scopedPersist);
          removeMigrating(window.localStorage, next, legacy);
        } catch {
          /* ignore */
        }
      }

      const earlier = resolveEarlierCodeLabSteps(challengeId, lang);
      // A previous visit's saved files must not skip the gate. Only an
      // accepted earlier lab opens the editor.
      let nextFiles = planted;
      let gate: CodeLabCarryPlan | null = null;
      let note: string | null = null;

      if (earlier.length > 0) {
        const plan = planCodeLabCarry(planted, earlier, solvedIds, challengeId);
        if (plan.unfinished.length > 0) {
          gate = plan;
          nextFiles = opts?.reset ? planted : loadSaved(scopedPersist, starter.files);
        } else {
          const base = opts?.reset ? planted : loadSaved(scopedPersist, starter.files);
          nextFiles = mergeCarriedFiles(base, plan);
          note = codeLabCarryNote(plan);
        }
      } else if (!opts?.reset) {
        nextFiles = loadSaved(scopedPersist, starter.files);
      }

      setCarryGate(gate);
      setCarryNote(note);
      const locked = Array.isArray(starter.readOnlyFiles) ? starter.readOnlyFiles : [];
      for (const path of locked) {
        if (planted[path] != null) nextFiles[path] = planted[path];
      }
      setReadOnlyFiles(locked.filter((path) => nextFiles[path] != null));
      setFiles(nextFiles);
      setEntryFile(starter.entryFile);
      setActiveEditorPath(starter.entryFile);
      // Do not persist while gated — carrying accepted work should be intentional.
      if (!gate) persistFiles(scopedPersist, nextFiles);
      return { lspAvailable: available, language: lang, files: nextFiles, gated: Boolean(gate) };
    } catch (err) {
      setStarterError(err instanceof Error ? err.message : 'Failed to load starter');
      return null;
    } finally {
      setLoadingStarter(false);
    }
  }, [challengeId, solvedIds]);

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  // Prefetch starter so API Spec is on the brief before Start workspace.
  const prefetchKeyRef = useRef('');
  useEffect(() => {
    if (!challengeId || startLocked) return;
    if (prefetchKeyRef.current === challengeId) return;
    prefetchKeyRef.current = challengeId;
    void loadStarter();
  }, [challengeId, loadStarter, startLocked]);

  const handleResetToStarter = useCallback((): void => {
    // Allowed before Start workspace once starter files are prefetched (clears
    // saved edits + Spec view); still blocked while gated or busy.
    if (busy || loadingStarter || carryGate || Object.keys(files).length === 0) return;
    setResetConfirmOpen(true);
  }, [busy, loadingStarter, carryGate, files]);

  const confirmResetToStarter = useCallback((): void => {
    setResetConfirmOpen(false);
    void loadStarter({ reset: true });
  }, [loadStarter]);

  const handleGoToEarlierLab = useCallback((): void => {
    const earlierId = blockedEarlier[0]?.challengeId || carryGate?.unfinished[0]?.challengeId;
    if (!earlierId) return;
    const earlierChallenge = challenges.find((entry) => entry.id === earlierId);
    if (!earlierChallenge) return;
    void onSelectChallenge(earlierChallenge);
  }, [blockedEarlier, carryGate, challenges, onSelectChallenge]);

  const startLspForFiles = useCallback(async (projectFiles: Record<string, string>): Promise<boolean> => {
    if (!challengeId) return false;
    setLspWanted(true);
    try {
      const lsp = await startCodeLabLsp({
        challengeId,
        language: 'python',
        files: projectFiles,
      });
      if (lsp.status !== 'ready') {
        throw new Error(lsp.error || `Unexpected status: ${lsp.status}`);
      }
      setLspPodReady(true);
      return true;
    } catch (err) {
      setLspWanted(false);
      setLspPodReady(false);
      setBootFailMessage(
        err instanceof Error ? err.message : 'Language server did not start',
      );
      return false;
    }
  }, [challengeId]);

  const loadStarterRef = useRef(loadStarter);
  loadStarterRef.current = loadStarter;
  const startLspForFilesRef = useRef(startLspForFiles);
  startLspForFilesRef.current = startLspForFiles;

  // Challenge list can arrive after the first boot check. Once every earlier
  // lab is accepted, drop the gate and reload this lab's planted starter.
  // If we opened behind the gate without LSP, start it now that the editor is live.
  const liftedGateKey = useRef('');
  useEffect(() => {
    if (!carryGate || !workspaceReady) return;
    const stillBlocked = carryGate.unfinished.some((step) => !solvedIds.has(step.challengeId));
    if (stillBlocked) return;
    const key = carryGate.unfinished.map((step) => step.challengeId).join(',');
    if (liftedGateKey.current === key) return;
    liftedGateKey.current = key;
    void (async () => {
      const loaded = await loadStarterRef.current();
      if (!loaded || loaded.gated) return;
      if (lspPodReady) return;
      if (!loaded.lspAvailable) {
        if (requiresLsp) {
          setWorkspaceReady(false);
          setBootFailedIndex(1);
          setBootFailMessage(
            'Language intelligence is required for this lab and is not enabled on the pack.',
          );
        }
        return;
      }
      const ok = await startLspForFilesRef.current(loaded.files);
      if (!ok && requiresLsp) {
        setWorkspaceReady(false);
        setBootFailedIndex(1);
      }
    })();
  }, [carryGate, solvedIds, workspaceReady, lspPodReady, requiresLsp]);

  // Reset boot when Start workspace begins a new attempt.
  useEffect(() => {
    if (notStarted) {
      setWorkspaceReady(false);
      setBootIndex(-1);
      setBootSkipLsp(false);
      setBootFailedIndex(null);
      setBootFailMessage(null);
      setLoadingStarter(false);
      return;
    }
    setWorkspaceReady(false);
    setBootIndex(0);
    setBootSkipLsp(false);
    setBootFailedIndex(null);
    setBootFailMessage(null);
  }, [notStarted, bootSeq, challengeId]);

  // Pace workspace boot: project → language server (default on) → editor.
  // Keep loadStarter/startLsp out of deps — solvedIds churn was aborting mid-LSP
  // and a concurrent /start while status=starting looked like a hard failure.
  useEffect(() => {
    if (notStarted || blockedEarlier.length > 0 || workspaceReady || bootFailedIndex != null) return undefined;
    if (bootIndex < 0) return undefined;
    let cancelled = false;

    const dwell = (ms: number): Promise<void> => new Promise((resolve) => {
      window.setTimeout(resolve, ms);
    });

    void (async () => {
      if (bootIndex === 0) {
        const loaded = await loadStarterRef.current();
        if (cancelled) return;
        if (!loaded) {
          setBootFailedIndex(0);
          setBootFailMessage('Could not load the project starter');
          return;
        }
        bootFilesRef.current = loaded.files;
        if (loaded.gated) {
          if (cancelled) return;
          setBootIndex(3);
          setWorkspaceReady(true);
          return;
        }
        // HTTP & APIs / Databases: never skip the language server.
        if (requiresLsp && !loaded.lspAvailable) {
          setBootFailedIndex(1);
          setBootFailMessage(
            'Language intelligence is required for this lab and is not enabled on the pack.',
          );
          return;
        }
        const skipLsp = !requiresLsp && !loaded.lspAvailable;
        setBootSkipLsp(skipLsp);
        await dwell(350);
        if (cancelled) return;
        setBootIndex(skipLsp ? 2 : 1);
        return;
      }

      if (bootIndex === 1) {
        const ok = await startLspForFilesRef.current(bootFilesRef.current);
        if (cancelled) return;
        if (!ok) {
          if (requiresLsp) {
            // Hard stop — do not open the editor without LSP on these tracks.
            setBootFailedIndex(1);
            return;
          }
          // Other tracks: still open the editor without language intelligence.
        }
        await dwell(350);
        if (cancelled) return;
        setBootIndex(2);
        return;
      }

      if (bootIndex === 2) {
        if (requiresLsp && !lspPodReadyRef.current) {
          setBootFailedIndex(1);
          setBootFailMessage('Language server did not start. Retry to open this lab.');
          return;
        }
        await dwell(400);
        if (cancelled) return;
        setBootIndex(3);
        setWorkspaceReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    notStarted,
    workspaceReady,
    bootFailedIndex,
    bootIndex,
    blockedEarlier.length,
    requiresLsp,
  ]);

  useEffect(() => {
    if (!challengeId) return;
    fetchChallenge(challengeId)
      .then((full) => setBriefChallenge(full))
      .catch(() => undefined);
  }, [challengeId]);

  useEffect(() => {
    if (briefTab !== 'solution' || !challengeId) return;
    if (solutionFiles || solutionError) return;
    let cancelled = false;
    setSolutionLoading(true);
    void fetchChallengeSolution(challengeId)
      .then((payload) => {
        if (cancelled) return;
        setSolutionFiles(payload.files || {});
        setSolutionEntrypoint(payload.entrypoint || null);
        setSolutionError(null);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setSolutionFiles(null);
        setSolutionError(e instanceof Error ? e.message : 'Failed to load solution');
      })
      .finally(() => {
        if (!cancelled) setSolutionLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [briefTab, challengeId, solutionFiles, solutionError]);

  const onChangeFiles = useCallback(
    (next: SparkProjectFiles) => {
      const merged = { ...next };
      for (const path of readOnlyFiles) {
        if (files[path] != null) merged[path] = files[path];
      }
      setFiles(merged);
      if (!carryGate) persistFiles(persistId, merged);
    },
    [persistId, carryGate, readOnlyFiles, files],
  );

  const onContentChange = useCallback(
    (path: string, content: string) => {
      notifyFileChange(path, content);
      if (!lspPodReady || !lspWanted) return;
      if (lspSyncTimerRef.current != null) window.clearTimeout(lspSyncTimerRef.current);
      lspSyncTimerRef.current = window.setTimeout(() => {
        const next = { ...filesRef.current, [path]: content };
        void syncCodeLabLsp({ challengeId, files: next }).catch(() => undefined);
      }, 1200);
    },
    [challengeId, lspPodReady, lspWanted, notifyFileChange],
  );

  useEffect(() => {
    return () => {
      if (!challengeId || !lspPodReady) return;
      void stopCodeLabLsp(challengeId).catch(() => undefined);
    };
  }, [challengeId, lspPodReady]);

  useEffect(() => {
    if (!notStarted || !challengeId) return;
    if (lspPodReady || lspWanted) {
      setLspWanted(false);
      setLspPodReady(false);
      disposeLspClient();
      void stopCodeLabLsp(challengeId).catch(() => undefined);
    }
  }, [notStarted, challengeId, disposeLspClient, lspPodReady, lspWanted]);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const progressMarksRef = useRef<{
    jobId: string | null;
    waitAt: number;
    runAt: number | null;
    doneAt: number | null;
  }>({ jobId: null, waitAt: Date.now(), runAt: null, doneAt: null });

  useEffect(() => {
    if (!busy) return undefined;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [busy, job?.id]);

  const refreshSubmissions = useCallback(async () => {
    if (!challengeId) return;
    try {
      const listed = await fetchChallengeK8sSubmissions(challengeId);
      setSubmissions(listed);
    } catch {
      /* keep prior list */
    }
  }, [challengeId]);

  useEffect(() => {
    void refreshSubmissions();
  }, [refreshSubmissions]);

  useEffect(() => {
    if (briefTab === 'submissions') void refreshSubmissions();
  }, [briefTab, refreshSubmissions]);

  const phases = useMemo(() => {
    const jobId = job?.id || (busy ? 'pending' : null);
    const clock = busy ? nowMs : (Number(job?.finishedAt) || nowMs);
    if (jobId) {
      const marks = progressMarksRef.current;
      if (marks.jobId !== jobId) {
        progressMarksRef.current = {
          jobId,
          waitAt: Number(job?.createdAt) || clock,
          runAt: null,
          doneAt: null,
        };
      }
      const active = codeLabActivePhaseId(job, busy);
      const cur = progressMarksRef.current;
      if (active === 'running' && cur.runAt == null) cur.runAt = clock;
      if (active === 'done' && cur.doneAt == null) {
        cur.doneAt = Number(job?.finishedAt) || clock;
        if (cur.runAt == null) cur.runAt = cur.doneAt;
      }
    }
    return phasesFromJob(job, busy, clock, {
      waitAt: progressMarksRef.current.waitAt,
      runAt: progressMarksRef.current.runAt,
      doneAt: progressMarksRef.current.doneAt,
    });
  }, [job, busy, nowMs]);
  const cases = useMemo(() => casesFromJob(job), [job]);
  const verdict = useMemo(() => {
    if (busy) return 'In Progress';
    if (!job) return null;
    if (job.gradeStatus === 'passed' || job.status === 'succeeded') return 'Passed';
    if (job.gradeStatus === 'failed' || job.status === 'failed' || job.status === 'cancelled') {
      return 'Failed';
    }
    return 'In Progress';
  }, [busy, job]);

  const submissionRows = useMemo((): CodeLabSubmission[] => {
    const rows = [...submissions];
    if (busy && job?.id) {
      const pending: CodeLabSubmission = {
        id: job.id,
        sessionId: '',
        challengeId: challengeId || null,
        name: '',
        status: 'grading',
        gradeStatus: 'grading',
        passed: false,
        message: 'In Progress',
        stdout: '',
        stderr: '',
        submittedAt: Number(job.createdAt) || Date.now(),
        gradedAt: null,
        pending: true,
      };
      if (!rows.some((r) => r.id === pending.id)) rows.unshift(pending);
    }
    return rows;
  }, [busy, challengeId, job, submissions]);

  const submitJob = useCallback(async () => {
    if (!challengeId || busy || loadingStarter) return;
    if (investigationLab && !investigationComplete(investigation, investigationSpec)) {
      setRunError('Fill every field in the Investigation tab, then Submit.');
      setMainTab('investigation');
      return;
    }
    setRunError(null);
    setBusy(true);
    setDrawerOpen(true);
    setDrawerTab('progress');
    setBriefTab('submissions');
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    const submitFiles = investigationLab
      ? { ...files, ...investigationFiles(pruneInvestigation(investigation, investigationSpec)) }
      : files;
    try {
      const finished = await runCodeLabJob({
        challengeId,
        mode: 'submit',
        language: language || null,
        files: submitFiles,
        signal: ac.signal,
        onJob: (j) => {
          jobIdRef.current = j.id;
          setJob({ ...j, mode: 'submit' });
        },
      });
      setJob({ ...finished, mode: 'submit' });
      setSelectedSubmissionId(finished.id);
      setDrawerTab(finished.status === 'succeeded' ? 'tests' : 'logs');
      await refreshSubmissions();
      if (finished.status === 'succeeded' || finished.gradeStatus === 'passed') {
        void refreshChallenges();
      }
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return;
      setRunError(err instanceof Error ? err.message : 'Submit failed');
      setDrawerTab('logs');
      await refreshSubmissions();
    } finally {
      setBusy(false);
    }
  }, [
    busy,
    challengeId,
    files,
    investigation,
    investigationLab,
    language,
    loadingStarter,
    refreshChallenges,
    refreshSubmissions,
  ]);

  const showBrief = isNarrow ? mobilePane === 'brief' : !briefCollapsed;
  const showWorkspace = isNarrow ? mobilePane === 'workspace' : true;
  const showResize = !isNarrow && !briefCollapsed;
  const gateSteps = blockedEarlier.length > 0 ? blockedEarlier : (carryGate?.unfinished ?? []);

  const onLabTourStep = useCallback((stepId: LabTourStepId) => {
    setBriefCollapsed(false);
    if (stepId === 'brief' || stepId === 'submissions') {
      setBriefTab(stepId === 'brief' ? 'description' : 'submissions');
    }
    if (stepId === 'investigation') setMainTab('investigation');
    else if (stepId === 'editor' || stepId === 'workspace') setMainTab('editor');
  }, []);

  useEffect(() => {
    const onMove = (e: MouseEvent): void => {
      if (!dragging.current || !shellRef.current) return;
      const rect = shellRef.current.getBoundingClientRect();
      setBriefWidth(clampBriefWidth(e.clientX - rect.left, rect.width));
    };
    const onUp = (): void => {
      if (!dragging.current) return;
      dragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  return (
    <div
      ref={shellRef}
      className={`workspace sandbox-workspace spark-platform-workspace k8s-lab-workspace code-lab-workspace${
        !isNarrow && briefCollapsed ? ' spark-brief-collapsed' : ''
      }${isNarrow ? ` workspace--mobile workspace--mobile-pane-${mobilePane}` : ''}`}
      style={
        isNarrow || briefCollapsed
          ? { gridTemplateColumns: 'minmax(0, 1fr)' }
          : { gridTemplateColumns: `${briefWidth}px 6px minmax(0, 1fr)` }
      }
    >
      {isNarrow ? (
        <WorkspaceMobileSwitcher
          pane={mobilePane}
          onChange={setMobilePane}
          briefLabel="Brief"
          workspaceLabel={investigationPrimary ? (investigationSpec?.tabLabel || 'Contract') : 'Editor'}
        />
      ) : null}
      {showBrief && (
        <div className="col spark-brief-col">
          <div className="panel sandbox-brief-panel--solo spark-brief-panel--bare" style={{ flex: 1 }}>
            <div className="spark-brief-tabs" role="tablist" aria-label="Problem sections">
              <BriefBackButton />
              <button
                type="button"
                role="tab"
                aria-selected={briefTab === 'description'}
                className={`spark-brief-tab${briefTab === 'description' ? ' active' : ''}`}
                data-lab-tour="brief"
                onClick={() => setBriefTab('description')}
              >
                Description
              </button>
              {showSchemaTab && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={briefTab === 'schema'}
                  className={`spark-brief-tab${briefTab === 'schema' ? ' active' : ''}`}
                  onClick={() => setBriefTab('schema')}
                >
                  Schema
                </button>
              )}
              {showErmTab && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={briefTab === 'erm'}
                  className={`spark-brief-tab${briefTab === 'erm' ? ' active' : ''}`}
                  onClick={() => setBriefTab('erm')}
                >
                  ER Diagram
                </button>
              )}
              {showApiSpecTab && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={briefTab === 'spec'}
                  className={`spark-brief-tab${briefTab === 'spec' ? ' active' : ''}`}
                  onClick={() => setBriefTab('spec')}
                >
                  API Spec
                </button>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={briefTab === 'solution'}
                className={`spark-brief-tab${briefTab === 'solution' ? ' active' : ''}`}
                onClick={() => {
                  if (hasAcknowledgedSolution(challengeId)) {
                    setBriefTab('solution');
                  } else {
                    setSolutionGateOpen(true);
                  }
                }}
              >
                Solution
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={briefTab === 'submissions'}
                className={`spark-brief-tab${briefTab === 'submissions' ? ' active' : ''}`}
                data-lab-tour="submissions"
                onClick={() => setBriefTab('submissions')}
              >
                Submissions
                {submissionRows.length > 0 ? (
                  <span className="spark-brief-tab-count">{submissionRows.length}</span>
                ) : null}
              </button>
              {!isNarrow ? (
                <button
                  type="button"
                  className="spark-brief-collapse-btn"
                  title="Collapse problem panel"
                  aria-label="Collapse problem panel"
                  onClick={() => setBriefCollapsed(true)}
                >
                  ⟨
                </button>
              ) : null}
            </div>
            <div className="panel-body spark-brief-body">
              {briefTab === 'spec' && showApiSpecTab && openApiPath ? (
                <OpenApiSpecPanel yaml={files[openApiPath] || ''} sourcePath={openApiPath} />
              ) : (
              <ProblemStatement
                challenge={briefChallenge || challenge}
                tab={briefTab}
                onSelectTab={setBriefTab}
                solutionFiles={solutionFiles}
                solutionEntrypoint={solutionEntrypoint}
                solutionLoading={solutionLoading}
                solutionError={solutionError}
                submissionsSlot={
                  briefTab === 'submissions' ? (
                    <div className="k8s-submission-table">
                      {submissionRows.length === 0 ? (
                        <p className="k8s-submission-empty">
                          No submissions yet. Use <strong>Submit</strong> in the editor — Progress,
                          logs, and test cases open in the results drawer.
                        </p>
                      ) : (
                        <>
                          <div className="k8s-submission-head">
                            <span>#</span>
                            <span>ID</span>
                            <span>Verdict</span>
                            <span>Submitted</span>
                          </div>
                          {submissionRows.map((sub, index) => {
                            const attempt = submissionRows.length - index;
                            const when = submissionStamp(sub.submittedAt);
                            const pending = Boolean(sub.pending) || (
                              busy
                              && sub.id === job?.id
                              && job?.status !== 'succeeded'
                              && job?.status !== 'failed'
                              && job?.status !== 'cancelled'
                            );
                            const passed = sub.passed || sub.gradeStatus === 'passed';
                            const rowVerdict = pending
                              ? 'In Progress'
                              : passed
                                ? 'Accepted'
                                : 'Wrong Answer';
                            const shortId = pending ? '—' : submissionShortId(sub.id);
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                className={`k8s-submission-row${
                                  pending ? ' is-pending' : passed ? ' is-pass' : ' is-fail'
                                }${selectedSubmissionId === sub.id ? ' is-selected' : ''}`}
                                aria-label={`${attempt}, ${pending ? 'in progress' : shortId}, ${rowVerdict}${when ? `, ${when}` : ''}`}
                                aria-disabled={pending || undefined}
                                disabled={pending}
                                onClick={() => {
                                  if (pending) return;
                                  setSelectedSubmissionId(sub.id);
                                  setDrawerOpen(true);
                                  setDrawerTab(passed ? 'tests' : 'logs');
                                }}
                              >
                                <span className="k8s-submission-num">{attempt}</span>
                                <span className="k8s-submission-sid" title={pending ? undefined : sub.id}>
                                  {shortId}
                                </span>
                                <span className="k8s-submission-verdict">{rowVerdict}</span>
                                <span className="k8s-submission-time">{when}</span>
                              </button>
                            );
                          })}
                        </>
                      )}
                    </div>
                  ) : null
                }
              />
              )}
            </div>
          </div>
        </div>
      )}

      {showResize && (
        <div
          className="spark-resize-handle"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize problem panel"
          onMouseDown={() => {
            dragging.current = true;
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none';
          }}
        />
      )}

      {!isNarrow && briefCollapsed ? (
        <button
          type="button"
          className="spark-brief-reopen-float"
          title="Show problem panel"
          aria-label="Show problem panel"
          onClick={() => setBriefCollapsed(false)}
        >
          ⟩
        </button>
      ) : null}

      {showWorkspace ? (
      <div className="col col-main">
        <div className="panel spark-ide-panel" style={{ flex: 1 }}>
          <div
            className="panel-header spark-ide-toolbar"
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}
          >
            <div className="k8s-lab-main-tabs" role="tablist" aria-label="Lab workspace">
              {!investigationPrimary ? (
                <button
                  type="button"
                  role="tab"
                  aria-selected={mainTab === 'editor'}
                  className={`k8s-lab-main-tab k8s-lab-main-tab--icon${mainTab === 'editor' ? ' active' : ''}`}
                  data-lab-tour="editor"
                  onClick={() => setMainTab('editor')}
                  aria-label="Editor"
                  title="Editor"
                >
                  <IconPen />
                  <span className="k8s-lab-main-tab-label">Editor</span>
                </button>
              ) : null}
              {investigationLab ? (
                <button
                  type="button"
                  role="tab"
                  aria-selected={mainTab === 'investigation'}
                  className={`k8s-lab-main-tab k8s-lab-main-tab--icon${mainTab === 'investigation' ? ' active' : ''}`}
                  data-lab-tour="investigation"
                  onClick={() => setMainTab('investigation')}
                  aria-label={investigationSpec?.tabLabel || 'Investigation'}
                  title={
                    investigationPrimary
                      ? `${investigationSpec?.tabLabel || 'Contract'} — fill the template, then Submit`
                      : 'Investigation — record what you find before submitting'
                  }
                >
                  <IconInvestigation />
                  <span className="k8s-lab-main-tab-label">
                    {investigationSpec?.tabLabel || 'Investigation'}
                  </span>
                </button>
              ) : null}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="spark-ide-btn spark-ide-btn--run spark-ide-btn--icon"
                data-lab-tour="reset"
                disabled={
                  busy ||
                  loadingStarter ||
                  gateSteps.length > 0 ||
                  Object.keys(files).length === 0
                }
                aria-label="Reset"
                title="Reset to starter code"
                onClick={handleResetToStarter}
              >
                <IconReset />
              </button>
              {(language || 'python') === 'python' ? (
                <span
                  className="spark-ide-lang-badge"
                  title="This editor supports Python"
                  aria-label="This editor supports Python"
                >
                  <IconPython size={15} />
                  <span className="spark-ide-lang-badge-label">Python</span>
                </span>
              ) : null}
              <button
                type="button"
                className="spark-ide-btn spark-ide-btn--submit"
                data-lab-tour="submit"
                disabled={
                  busy ||
                  !workspaceReady ||
                  loadingStarter ||
                  Boolean(carryGate) ||
                  gateSteps.length > 0 ||
                  (mainTab === 'editor' && Object.keys(files).length === 0)
                }
                onClick={() => void submitJob()}
              >
                Submit
              </button>
            </div>
          </div>
          <div
            className={[
              'panel-body flush spark-ide-body',
              drawerOpen ? 'spark-ide-body--job-open' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            data-lab-tour="workspace"
          >
            {gateSteps.length > 0 ? (
              <div className="panel spark-ide-panel project-carry-gate" style={{ flex: 1, height: '100%' }}>
                <div className="project-carry-gate-card">
                  <p className="project-carry-gate-eyebrow">Earlier lab first</p>
                  <p className="project-carry-gate-body">
                    This lab continues the TravelBuddy project. The editor opens after every
                    earlier lab in the project has an accepted submit.
                  </p>
                  <ul className="project-carry-gate-list">
                    {gateSteps.map((step) => {
                      const saved = readSavedFiles(step.persistId);
                      const status = solvedIds.has(step.challengeId)
                        ? 'solved'
                        : saved
                          ? 'in progress'
                          : 'not started';
                      return (
                        <li key={step.challengeId}>
                          <span>{step.label}</span>
                          <span>{status}</span>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="project-carry-gate-actions">
                    <button
                      type="button"
                      className="spark-ide-btn spark-ide-btn--run"
                      onClick={handleGoToEarlierLab}
                    >
                      Go to previous labs
                    </button>
                  </div>
                </div>
              </div>
            ) : notStarted ? (
              startLocked ? (
                <div className="k8s-lab-locked k8s-lab-standby" role="status">
                  <p className="k8s-lab-signin-note">Log in in order to start your workspace.</p>
                  <button
                    type="button"
                    className="spark-ide-btn k8s-lab-locked-retry"
                    onClick={() =>
                      onRequestLogin(`${window.location.pathname}${window.location.search}`, {
                        title: 'Sign in to start your workspace',
                        body: 'Log in in order to start your workspace.',
                      })
                    }
                  >
                    Sign in
                  </button>
                </div>
              ) : (
              <div className="k8s-lab-locked k8s-lab-standby" role="status">
                <svg className="k8s-lab-locked-icon" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M10 8.5v7l6-3.5-6-3.5z" fill="currentColor" />
                </svg>
                <strong>Your workspace is not started</strong>
                <p>
                  {investigationPrimary
                    ? 'The description is on the left. Start the workspace to open the contract template.'
                    : 'The description is on the left. Start the workspace when you want the editor and language server.'}
                </p>
                {challenge ? (
                  <button
                    type="button"
                    className="spark-ide-btn k8s-lab-locked-retry"
                    onClick={() => {
                      if (isNarrow) setMobilePane('workspace');
                      void onSelectChallenge(challenge, { start: true });
                    }}
                  >
                    Start workspace
                  </button>
                ) : null}
              </div>
              )
            ) : !workspaceReady ? (
              <div className="k8s-lab-terminal-warming is-boot" role="status" aria-live="polite">
                <div>
                  <CodeLabBootLog
                    currentIndex={Math.min(bootIndex, CODE_LAB_BOOT_PHASES.length - 1)}
                    skipLanguageServer={
                      !requiresLsp && (bootSkipLsp || investigationPrimary)
                    }
                    failedIndex={bootFailedIndex}
                    failMessage={bootFailMessage || starterError}
                  />
                  {bootFailedIndex != null && challenge ? (
                    <button
                      type="button"
                      className="spark-ide-btn k8s-lab-locked-retry"
                      onClick={() => {
                        if (isNarrow) setMobilePane('workspace');
                        void onSelectChallenge(challenge, { start: true });
                      }}
                    >
                      Try again
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (mainTab === 'investigation' || investigationPrimary) && investigationLab && investigationSpec ? (
              <div className="k8s-lab-investigation-pane" style={{ overflow: 'auto', height: '100%' }}>
                <SparkInvestigationForm
                  spec={investigationSpec}
                  value={investigation}
                  onChange={setInvestigation}
                />
              </div>
            ) : (
              <div className="code-lab-editor-stack">
                {carryNote ? (
                  <div className="project-carry-note" role="status">
                    <span>{carryNote}</span>
                    <button type="button" aria-label="Dismiss" onClick={() => setCarryNote(null)}>
                      ×
                    </button>
                  </div>
                ) : null}
                <SparkProjectEditor
                  key={persistId}
                  files={files}
                  onChangeFiles={onChangeFiles}
                  entryFile={entryFile}
                  readOnlyFiles={readOnlyFiles}
                  onContentChange={onContentChange}
                  onActivePathChange={setActiveEditorPath}
                  onEditorMount={bindEditor}
                />
              </div>
            )}

            {drawerOpen ? (
              <div className="spark-job-drawer spark-results-drawer" id="code-lab-results-drawer">
                <div className="spark-job-drawer-header spark-results-tabs-header">
                  <div className="spark-results-tabs" aria-label="Results">
                    <button
                      type="button"
                      className={`spark-results-tab${drawerTab === 'progress' ? ' active' : ''}`}
                      onClick={() => setDrawerTab('progress')}
                    >
                      Progress
                    </button>
                    <button
                      type="button"
                      className={`spark-results-tab${drawerTab === 'logs' ? ' active' : ''}`}
                      onClick={() => setDrawerTab('logs')}
                    >
                      Logs
                    </button>
                    <button
                      type="button"
                      className={`spark-results-tab${drawerTab === 'tests' ? ' active' : ''}`}
                      onClick={() => setDrawerTab('tests')}
                    >
                      Test cases
                    </button>
                  </div>
                  <div className="spark-results-header-right">
                    {verdict ? (
                      <div className="spark-results-meta">
                        <span
                          className={`spark-grade-badge ${
                            verdict === 'Passed'
                              ? 'spark-grade-badge--ok'
                              : verdict === 'Failed'
                                ? 'spark-grade-badge--fail'
                                : 'spark-grade-badge--run'
                          }`}
                        >
                          {verdict}
                        </span>
                      </div>
                    ) : null}
                    <button
                      type="button"
                      className="spark-results-close"
                      onClick={() => setDrawerOpen(false)}
                      title="Close results"
                      aria-label="Close results"
                    >
                      ×
                    </button>
                  </div>
                </div>
                {drawerTab === 'progress' ? (
                  <div className="spark-job-drawer-body">
                    {runError ? <p className="text-danger">{runError}</p> : null}
                    {phases.length === 0 ? (
                      <p className="muted">Submit to see progress.</p>
                    ) : (
                      <div className="spark-progress">
                        <div className="spark-progress-heading">Progress</div>
                        <div
                          className={`spark-progress-track${verdict === 'Failed' ? ' is-fail' : ''}`}
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(
                            (Math.max(
                              0,
                              phases.findIndex((p) => p.state === 'active' || p.state === 'failed'),
                            )
                              / Math.max(1, phases.length - 1))
                              * 100,
                          )}
                        >
                          <div
                            className="spark-progress-bar"
                            style={{
                              width: `${Math.round(
                                (Math.max(
                                  0,
                                  phases.findIndex((p) => p.state === 'active' || p.state === 'failed'),
                                )
                                  / Math.max(1, phases.length - 1))
                                  * 100,
                              )}%`,
                            }}
                          />
                        </div>
                        <ol className="spark-progress-steps">
                          {phases.map((p) => {
                            const tone =
                              p.state === 'done'
                                ? 'is-done'
                                : p.state === 'failed'
                                  ? 'is-fail'
                                  : p.state === 'active'
                                    ? 'is-active'
                                    : 'is-todo';
                            const dur = formatCodeLabStepDuration(p.durationMs);
                            return (
                              <li key={p.id} className={`spark-progress-step ${tone}`}>
                                <span className="spark-progress-dot" aria-hidden />
                                <span className="spark-progress-label">{p.label}</span>
                                {dur ? (
                                  <span className="spark-progress-step-time" title="Time in this step">
                                    {dur}
                                  </span>
                                ) : null}
                              </li>
                            );
                          })}
                        </ol>
                      </div>
                    )}
                  </div>
                ) : drawerTab === 'logs' ? (
                  <div className="spark-job-drawer-body">
                    {runError ? <p className="text-danger">{runError}</p> : null}
                    <pre className="spark-job-logs">
                      {job?.logs || (busy ? 'Waiting for resources…\n' : 'No logs yet.')}
                    </pre>
                  </div>
                ) : (
                  <div className="spark-job-drawer-body">
                    <div className="spark-eval">
                      <div className="spark-eval-heading">Test cases</div>
                      {cases.length === 0 ? (
                        <p className="muted">
                          {busy
                            ? 'Checks will appear as the runner executes…'
                            : 'Submit to see test cases.'}
                        </p>
                      ) : (
                        <ul className="spark-eval-checks">
                          {cases.map((c, index) => {
                            const tone =
                              c.status === 'passed'
                                ? 'is-ok'
                                : c.status === 'failed'
                                  ? 'is-fail'
                                  : 'is-skip';
                            const statusLabel =
                              c.status === 'passed'
                                ? 'Passed'
                                : c.status === 'failed'
                                  ? 'Failed'
                                  : c.status === 'skipped'
                                    ? 'Skipped'
                                    : 'Running';
                            return (
                              <li key={c.id} className={tone}>
                                <details className="spark-eval-case">
                                  <summary className="spark-eval-case-head">
                                    <span className="spark-eval-case-chevron" aria-hidden />
                                    <span className="spark-eval-mark" aria-hidden>
                                      {c.status === 'passed' ? '✓' : c.status === 'failed' ? '✗' : '●'}
                                    </span>
                                    <span className="spark-eval-label">
                                      {`Test case ${index + 1}`}
                                    </span>
                                  </summary>
                                  <div className="spark-eval-case-body">
                                    <p className="spark-eval-case-meta">
                                      <span className="spark-eval-case-status">{statusLabel}</span>
                                      <code className="spark-eval-case-id">{c.name}</code>
                                    </p>
                                  </div>
                                </details>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                className="spark-results-reopen"
                onClick={() => setDrawerOpen(true)}
                title="Show results"
              >
                <span>Results{verdict ? `: ${verdict}` : ''}</span>
                <span className="spark-results-reopen-chevron" aria-hidden>⌃</span>
              </button>
            )}
          </div>
        </div>
      </div>
      ) : null}

      <SolutionGateModal
        open={solutionGateOpen}
        challengeId={challengeId}
        onCancel={() => setSolutionGateOpen(false)}
        onConfirm={() => {
          setSolutionGateOpen(false);
          setBriefTab('solution');
        }}
      />
      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset this lab?"
        confirmLabel="Reset lab"
        cancelLabel="Cancel"
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={confirmResetToStarter}
        busy={loadingStarter}
      >
        <p>
          Reset this lab. Your edits here are discarded and the planted starter comes back.
          Finished earlier labs stay as they are — this lab does not pull their files in.
        </p>
      </ConfirmDialog>
      <LabFirstTour enabled={!isNarrow && !startLocked} onActivateStep={onLabTourStep} />
    </div>
  );
}
