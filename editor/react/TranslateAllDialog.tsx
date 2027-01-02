import { useId, useState } from 'react';
import { Button } from '../../components/ui/button';
import { Dialog, DialogActions, DialogContent, DialogTitle } from '../../components/ui/dialog';
import { CircularProgress } from '../../components/ui/misc';
import { Alert } from '../../components/ui/snackbar';
import type { Language } from '../types';

type Scope = 'overwrite' | 'missing';

/** What the running translation has reported for one language so far. */
export interface TranslateProgress {
  processed: number;
  done?: boolean;
  failed?: string;
}

export interface TranslateAllDialogProps {
  open: boolean;
  primary: Language;
  supported: Language[];
  onClose(): void;
  /** Resolves once the stream completes. Rejects with a message to show when the run failed. */
  onTranslate(input: {
    sourceLanguage: Language;
    targetLanguages: Language[];
    scope: Scope;
  }): Promise<void>;
  /** Live progress feed dispatched by the parent. */
  progress: Partial<Record<Language, TranslateProgress>>;
}

const LANGUAGE_NAMES: Record<Language, string> = {
  th: 'Thai', en: 'English', es: 'Spanish', fr: 'French', de: 'German',
  it: 'Italian', pt: 'Portuguese', hr: 'Croatian', 'de-ch': 'Swiss German',
  'fr-ch': 'Swiss French', 'it-ch': 'Swiss Italian', nl: 'Dutch',
  fi: 'Finnish', no: 'Norwegian', sv: 'Swedish', ro: 'Romanian',
  hu: 'Hungarian', pl: 'Polish', cs: 'Czech',
};

const SCOPES: { value: Scope; label: string; hint: string }[] = [
  {
    value: 'missing',
    label: 'Only missing translations',
    hint: 'Keeps every translation you already have.',
  },
  {
    value: 'overwrite',
    label: 'Overwrite all',
    hint: 'Replaces existing translations, including ones edited by hand.',
  },
];

const OPTION =
  'flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-sm transition';
const optionTone = (checked: boolean, disabled: boolean) =>
  [
    checked ? 'border-main-color bg-main-color/10' : 'border-line-strong',
    disabled ? 'cursor-default' : 'cursor-pointer',
    !checked && !disabled && 'hover:bg-hover',
  ]
    .filter(Boolean)
    .join(' ');

/** Mounted per opening, so the selection starts from the languages the page has right then. */
export function TranslateAllDialog({ open, ...props }: TranslateAllDialogProps) {
  return open ? <OpenTranslateAllDialog {...props} /> : null;
}

function OpenTranslateAllDialog({
  primary,
  supported,
  onClose,
  onTranslate,
  progress,
}: Omit<TranslateAllDialogProps, 'open'>) {
  const scopeName = useId();
  // Kept from opening: the page reloads after a run and drops a language that failed.
  const [languages] = useState(() => supported.filter((l) => l !== primary));
  const [targets, setTargets] = useState(languages);
  const [scope, setScope] = useState<Scope>('missing');
  const [running, setRunning] = useState(false);
  /** The languages of the latest run; empty until one starts. */
  const [started, setStarted] = useState<Language[]>([]);
  const [error, setError] = useState<string | null>(null);

  const isSettled = (lang: Language) => !!(progress[lang]?.done || progress[lang]?.failed);
  // The server translates one language at a time, in this order.
  const active = running ? started.find((l) => !isSettled(l)) : undefined;
  const failures = started.filter((l) => progress[l]?.failed);

  const close = () => {
    if (!running) onClose();
  };

  function toggle(lang: Language) {
    setTargets((prev) =>
      languages.filter((l) => (l === lang ? !prev.includes(l) : prev.includes(l))),
    );
  }

  async function start() {
    setRunning(true);
    setStarted(targets);
    setError(null);
    try {
      await onTranslate({ sourceLanguage: primary, targetLanguages: targets, scope });
    } catch (err) {
      setError((err instanceof Error && err.message) || 'Translation failed. Please try again.');
    } finally {
      setRunning(false);
    }
  }

  function status(lang: Language) {
    if (!started.includes(lang)) return null;
    const { processed = 0, done, failed } = progress[lang] ?? {};
    if (failed) return <span className="text-red-700 dark:text-red-400">Failed</span>;
    if (done && processed === 0) return 'Nothing to translate';
    if (done) {
      return (
        <span className="text-green-800 dark:text-green-400">
          ✓ {processed} {processed === 1 ? 'text' : 'texts'}
        </span>
      );
    }
    if (lang === active) {
      return (
        <>
          <CircularProgress size={12} />
          Translating…
        </>
      );
    }
    return running ? 'Waiting' : null;
  }

  return (
    <Dialog open onClose={close} fullWidth maxWidth="sm">
      <DialogTitle>Translate landing page</DialogTitle>
      <DialogContent dividers>
        {languages.length === 0 ? (
          <div className="py-6 text-center text-sm text-fg-muted">
            <p className="font-semibold text-fg">
              This page is only in {LANGUAGE_NAMES[primary]}
            </p>
            <p className="mt-1">
              Add a language in the <strong>Supported languages</strong> field under General
              Information, then come back here to translate it.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <p className="text-sm text-fg-muted">
              From <strong className="text-fg">{LANGUAGE_NAMES[primary]}</strong> (primary
              language). Translations are saved as soon as the run finishes.
            </p>

            <fieldset disabled={running} className="min-w-0">
              <legend className="sr-only">Languages to translate into</legend>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span aria-hidden className="text-sm font-semibold">
                  Translate into
                </span>
                <Button
                  size="small"
                  label={targets.length === languages.length ? 'Clear all' : 'Select all'}
                  className="-mr-3 border-transparent text-fg-muted hover:bg-hover hover:text-fg"
                  onClick={() =>
                    setTargets(targets.length === languages.length ? [] : languages)
                  }
                />
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {languages.map((lang) => {
                  const checked = targets.includes(lang);
                  return (
                    <label key={lang} className={`${OPTION} ${optionTone(checked, running)}`}>
                      <input
                        type="checkbox"
                        className="h-4 w-4 shrink-0 accent-main-color"
                        checked={checked}
                        onChange={() => toggle(lang)}
                      />
                      <span className="min-w-0 flex-1">{LANGUAGE_NAMES[lang]}</span>
                      <span className="flex shrink-0 items-center gap-1.5 text-xs text-fg-muted">
                        {status(lang)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset disabled={running} className="min-w-0">
              <legend className="mb-2 text-sm font-semibold">What to translate</legend>
              <div className="flex flex-col gap-2">
                {SCOPES.map(({ value, label, hint }) => (
                  <label
                    key={value}
                    className={`${OPTION} ${optionTone(scope === value, running)}`}
                  >
                    <input
                      type="radio"
                      name={scopeName}
                      className="h-4 w-4 shrink-0 accent-main-color"
                      checked={scope === value}
                      onChange={() => setScope(value)}
                    />
                    <span className="min-w-0">
                      {label}
                      <span className="block text-xs text-fg-muted">{hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        )}
      </DialogContent>
      {/* Outside the scrolling content, so it is seen on a phone too. */}
      {(error || failures.length > 0) && (
        <Alert severity="error" className="mx-6 mt-3 max-h-32 shrink-0 overflow-y-auto">
          {error && <p>{error}</p>}
          {failures.map((lang) => (
            <p key={lang}>
              <strong>{LANGUAGE_NAMES[lang]}:</strong> {progress[lang]?.failed}
            </p>
          ))}
        </Alert>
      )}
      <DialogActions>
        <Button
          label={started.length > 0 || languages.length === 0 ? 'Close' : 'Cancel'}
          className="border-line-strong text-fg hover:bg-hover"
          onClick={close}
          disabled={running}
        />
        {languages.length > 0 && (
          <Button
            variant="contained"
            onClick={start}
            disabled={running || targets.length === 0}
            startIcon={running && <CircularProgress size={14} className="text-current" />}
          >
            {running
              ? 'Translating…'
              : targets.length === 0
                ? 'Translate'
                : `Translate ${targets.length} ${targets.length === 1 ? 'language' : 'languages'}`}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
