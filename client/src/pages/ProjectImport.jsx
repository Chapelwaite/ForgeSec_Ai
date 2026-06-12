import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileArchive,
  FilePlus2,
  Folder,
  Github,
  Loader2,
  RefreshCw,
  Rocket,
  Sparkles,
  Upload,
  XCircle,
} from 'lucide-react';

import { useToast } from '../hooks/useToast';
import { usePolling } from '../hooks/usePolling';
import { importsApi } from '../api/importsApi';
import { projectsApi } from '../api/projectsApi';
import { scansApi } from '../api/scansApi';
import { errMsg } from '../api/axios';

import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Textarea from '../components/ui/Textarea';
import ProgressBar from '../components/ui/ProgressBar';
import StackBadge from '../components/projects/StackBadge';

// ---------------------------------------------------------------------------
// Source definitions
// ---------------------------------------------------------------------------
const SOURCES = [
  {
    id: 'SAMPLE_TARGET',
    icon: Sparkles,
    title: 'Sample target',
    badge: 'Recommended',
    description: 'Spin up a deliberately vulnerable Express demo app to explore ForgeSec in seconds.',
  },
  {
    id: 'ZIP_UPLOAD',
    icon: FileArchive,
    title: 'ZIP upload',
    description: 'Upload a .zip archive of your source code. We extract and analyze it locally.',
  },
  {
    id: 'GITHUB',
    icon: Github,
    title: 'GitHub repository',
    description: 'Clone a public repository by URL and branch, then map routes and data models.',
  },
  {
    id: 'MANUAL',
    icon: FilePlus2,
    title: 'Manual',
    description: 'Create an empty project shell and wire up findings and scans yourself.',
  },
];

const STEPS = [
  { key: 1, label: 'Choose source' },
  { key: 2, label: 'Provide details' },
  { key: 3, label: 'Import' },
];

// ---------------------------------------------------------------------------
// Inline helper components
// ---------------------------------------------------------------------------
function Stepper({ step }) {
  return (
    <div className="flex items-center gap-2 sm:gap-4">
      {STEPS.map((s, i) => {
        const done = step > s.key;
        const active = step === s.key;
        return (
          <div key={s.key} className="flex flex-1 items-center gap-2 sm:gap-4">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold transition ${
                  active
                    ? 'border-accent-500 bg-accent-500/15 text-accent-400'
                    : done
                    ? 'border-accent-500/40 bg-accent-500/10 text-accent-400'
                    : 'border-ink-700 bg-ink-800 text-slate-500'
                }`}
              >
                {done ? <CheckCircle2 className="h-4 w-4" /> : s.key}
              </div>
              <span
                className={`hidden text-sm font-medium sm:block ${
                  active ? 'text-slate-100' : done ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {s.label}
              </span>
            </div>
            {i < STEPS.length - 1 ? (
              <div className={`h-px flex-1 ${done ? 'bg-accent-500/40' : 'bg-ink-700'}`} />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function SourceCard({ source, selected, onSelect }) {
  const Icon = source.icon;
  return (
    <button
      type="button"
      onClick={() => onSelect(source.id)}
      aria-pressed={selected}
      className={`card card-hover group relative flex h-full flex-col items-start gap-3 p-5 text-left transition ${
        selected ? 'border-accent-500 ring-1 ring-accent-500/40' : ''
      }`}
    >
      {source.badge ? (
        <span className="badge absolute right-3 top-3 bg-accent-500/15 text-accent-400">{source.badge}</span>
      ) : null}
      <div
        className={`flex h-11 w-11 items-center justify-center rounded-lg border transition ${
          selected
            ? 'border-accent-500/50 bg-accent-500/15 text-accent-400'
            : 'border-ink-700 bg-ink-800 text-slate-400 group-hover:text-accent-400'
        }`}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <h3 className="text-base font-semibold text-slate-100">{source.title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-400">{source.description}</p>
      </div>
      <div
        className={`mt-auto flex items-center gap-1.5 pt-2 text-xs font-medium ${
          selected ? 'text-accent-400' : 'text-slate-500'
        }`}
      >
        {selected ? (
          <>
            <CheckCircle2 className="h-3.5 w-3.5" /> Selected
          </>
        ) : (
          'Select'
        )}
      </div>
    </button>
  );
}

function StatusRow({ label, children }) {
  return (
    <div className="flex flex-col gap-1 border-t border-ink-700/70 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span className="text-sm text-slate-400">{label}</span>
      <div className="text-sm text-slate-200">{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function ProjectImport() {
  const navigate = useNavigate();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [step, setStep] = useState(1);
  const [sourceType, setSourceType] = useState('SAMPLE_TARGET');

  // Step-2 form fields
  const [name, setName] = useState('Vulnerable Express Demo');
  const [description, setDescription] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [branch, setBranch] = useState('main');
  const [file, setFile] = useState(null);
  const [uploadPct, setUploadPct] = useState(0);

  // Submission / import state
  const [submitting, setSubmitting] = useState(false);
  const [projectId, setProjectId] = useState(null);
  const [importState, setImportState] = useState('IMPORTING'); // IMPORTING | READY | FAILED
  const [importInfo, setImportInfo] = useState(null); // { detectedStack, _count, lastImportedAt }
  const [importError, setImportError] = useState('');
  const [startingScan, setStartingScan] = useState(false);

  const isManual = sourceType === 'MANUAL';
  const selectedSource = useMemo(() => SOURCES.find((s) => s.id === sourceType), [sourceType]);

  // -- Step 1 -> Step 2: choosing a source resets sensible defaults ----------
  const chooseSource = (id) => {
    setSourceType(id);
    if (id === 'SAMPLE_TARGET') setName('Vulnerable Express Demo');
    else if (name === 'Vulnerable Express Demo') setName('');
  };

  const goToDetails = () => {
    if (!sourceType) {
      toast.error('Pick an import source to continue.');
      return;
    }
    setStep(2);
  };

  const backToSource = () => setStep(1);

  // -- Validation for step 2 -------------------------------------------------
  const detailsError = useMemo(() => {
    if (sourceType === 'SAMPLE_TARGET') return null; // name optional, has default
    if (sourceType === 'ZIP_UPLOAD') {
      if (!file) return 'Choose a .zip archive to upload.';
      if (!name.trim()) return 'Give the project a name.';
      return null;
    }
    if (sourceType === 'GITHUB') {
      if (!repoUrl.trim()) return 'Enter a repository URL.';
      if (!/^https?:\/\/.+/i.test(repoUrl.trim()) && !/^git@/i.test(repoUrl.trim()))
        return 'Enter a valid repository URL (https:// or git@).';
      return null;
    }
    if (sourceType === 'MANUAL') {
      if (!name.trim()) return 'Give the project a name.';
      return null;
    }
    return null;
  }, [sourceType, file, name, repoUrl]);

  const onFileChange = (e) => {
    const f = e.target.files?.[0] || null;
    setFile(f);
    if (f && !name.trim()) {
      setName(f.name.replace(/\.zip$/i, ''));
    }
  };

  // -- Submit (create / import) ----------------------------------------------
  const handleSubmit = async () => {
    if (detailsError) {
      toast.error(detailsError);
      return;
    }
    setSubmitting(true);
    setUploadPct(0);
    try {
      let project;
      if (sourceType === 'SAMPLE_TARGET') {
        const res = await importsApi.sample({ name: name.trim() || 'Vulnerable Express Demo' });
        project = res.project;
      } else if (sourceType === 'ZIP_UPLOAD') {
        const res = await importsApi.zip(file, { name: name.trim() }, (ev) => {
          if (ev?.total) setUploadPct(Math.round((ev.loaded / ev.total) * 100));
        });
        project = res.project;
      } else if (sourceType === 'GITHUB') {
        const res = await importsApi.github({
          repoUrl: repoUrl.trim(),
          branch: branch.trim() || 'main',
          name: name.trim() || undefined,
        });
        project = res.project;
      } else {
        const res = await projectsApi.create({
          name: name.trim(),
          description: description.trim() || undefined,
          sourceType: 'MANUAL',
        });
        project = res.project;
      }

      if (!project?.id) throw new Error('The server did not return a project.');

      setProjectId(project.id);
      if (isManual) {
        setImportState('READY');
        setImportInfo(null);
        toast.success('Project created.');
      } else {
        setImportState(project.status === 'READY' ? 'READY' : 'IMPORTING');
        setImportInfo(null);
        setImportError('');
        toast.success('Import started.');
      }
      setStep(3);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSubmitting(false);
    }
  };

  // -- Step 3 polling for non-manual imports ---------------------------------
  const polling = step === 3 && !isManual && !!projectId && importState === 'IMPORTING';

  const pollStatus = useCallback(async () => {
    if (!projectId) return;
    try {
      const { project } = await importsApi.status(projectId);
      if (!project) return;
      if (project.status === 'READY') {
        setImportInfo(project);
        setImportState('READY');
        toast.success('Import complete — project is ready.');
      } else if (project.status === 'FAILED') {
        setImportInfo(project);
        setImportError('The import failed. The source could not be processed.');
        setImportState('FAILED');
        toast.error('Import failed.');
      } else {
        setImportInfo(project);
      }
    } catch (e) {
      // Transient errors shouldn't kill the wizard; surface once and keep polling.
      setImportError(errMsg(e));
    }
  }, [projectId, toast]);

  usePolling(pollStatus, 2500, polling);

  // Kick off an immediate status check the first time we land on step 3.
  const kickedRef = useRef(false);
  if (step === 3 && !isManual && projectId && !kickedRef.current && importState === 'IMPORTING') {
    kickedRef.current = true;
    pollStatus();
  }
  if (step !== 3 && kickedRef.current) kickedRef.current = false;

  // -- Retry a failed import -------------------------------------------------
  const retryImport = () => {
    setProjectId(null);
    setImportInfo(null);
    setImportError('');
    setImportState('IMPORTING');
    kickedRef.current = false;
    setStep(2);
  };

  // -- Start first scan ------------------------------------------------------
  const startFirstScan = async () => {
    if (!projectId) return;
    setStartingScan(true);
    try {
      const { scan } = await scansApi.create({ projectId, type: 'FULL' });
      if (!scan?.id) throw new Error('Scan was not created.');
      toast.success('Scan started.');
      navigate('/scans/' + scan.id);
    } catch (e) {
      toast.error(errMsg(e));
      setStartingScan(false);
    }
  };

  const fileCount = importInfo?._count?.files;

  // =========================================================================
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link to="/projects" className="link mb-2 inline-flex items-center gap-1.5 text-sm">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to projects
          </Link>
          <h1 className="section-title text-2xl font-bold text-slate-100">Import a project</h1>
          <p className="mt-1 text-sm text-slate-400">
            Bring code into ForgeSec to map routes, model data and surface security findings.
          </p>
        </div>
      </div>

      {/* Stepper */}
      <div className="panel mb-6 p-4 sm:p-5">
        <Stepper step={step} />
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* STEP 1 — Choose source */}
      {/* ---------------------------------------------------------------- */}
      {step === 1 ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {SOURCES.map((s) => (
              <SourceCard key={s.id} source={s} selected={sourceType === s.id} onSelect={chooseSource} />
            ))}
          </div>
          <div className="flex justify-end">
            <Button onClick={goToDetails} icon={ArrowRight} disabled={!sourceType}>
              Continue
            </Button>
          </div>
        </div>
      ) : null}

      {/* ---------------------------------------------------------------- */}
      {/* STEP 2 — Provide details */}
      {/* ---------------------------------------------------------------- */}
      {step === 2 ? (
        <div className="card p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3 border-b border-ink-700 pb-4">
            {selectedSource ? (
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-accent-500/40 bg-accent-500/10 text-accent-400">
                <selectedSource.icon className="h-5 w-5" />
              </div>
            ) : null}
            <div>
              <h2 className="text-lg font-semibold text-slate-100">{selectedSource?.title}</h2>
              <p className="text-sm text-slate-400">{selectedSource?.description}</p>
            </div>
          </div>

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit();
            }}
          >
            {sourceType === 'SAMPLE_TARGET' ? (
              <>
                <Input
                  id="name"
                  label="Project name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Vulnerable Express Demo"
                  icon={Folder}
                  autoFocus
                />
                <div className="rounded-lg border border-accent-500/20 bg-accent-500/5 p-3 text-sm text-slate-300">
                  This provisions a ready-made vulnerable Express application. Perfect for a first scan with no setup.
                </div>
              </>
            ) : null}

            {sourceType === 'ZIP_UPLOAD' ? (
              <>
                <div>
                  <label className="label" htmlFor="zip">
                    Source archive (.zip)
                  </label>
                  <input
                    id="zip"
                    ref={fileInputRef}
                    type="file"
                    accept=".zip,application/zip,application/x-zip-compressed"
                    onChange={onFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-ink-600 bg-ink-800/50 px-4 py-8 text-center transition hover:border-accent-500/50 hover:bg-ink-800"
                  >
                    <Upload className="h-6 w-6 text-slate-500" />
                    {file ? (
                      <span className="text-sm font-medium text-slate-200">
                        {file.name}
                        <span className="ml-2 text-xs text-slate-500">
                          ({(file.size / 1024 / 1024).toFixed(2)} MB)
                        </span>
                      </span>
                    ) : (
                      <>
                        <span className="text-sm font-medium text-slate-300">Click to choose a .zip file</span>
                        <span className="text-xs text-slate-500">Your code is extracted and analyzed locally</span>
                      </>
                    )}
                  </button>
                </div>
                <Input
                  id="name"
                  label="Project name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="My application"
                  icon={Folder}
                />
              </>
            ) : null}

            {sourceType === 'GITHUB' ? (
              <>
                <Input
                  id="repoUrl"
                  label="Repository URL"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/org/repo"
                  icon={Github}
                  autoFocus
                />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    id="branch"
                    label="Branch"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    placeholder="main"
                  />
                  <Input
                    id="name"
                    label="Project name (optional)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Defaults to repo name"
                    icon={Folder}
                  />
                </div>
              </>
            ) : null}

            {sourceType === 'MANUAL' ? (
              <>
                <Input
                  id="name"
                  label="Project name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="My application"
                  icon={Folder}
                  autoFocus
                />
                <div>
                  <label className="label" htmlFor="description">
                    Description (optional)
                  </label>
                  <Textarea
                    id="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What is this project? Tech stack, scope, anything useful."
                    rows={4}
                  />
                </div>
              </>
            ) : null}

            {/* Upload progress while submitting a ZIP */}
            {sourceType === 'ZIP_UPLOAD' && submitting && uploadPct > 0 && uploadPct < 100 ? (
              <div>
                <div className="mb-1 text-xs text-slate-400">Uploading… {uploadPct}%</div>
                <ProgressBar value={uploadPct} tone="accent" />
              </div>
            ) : null}

            {detailsError ? <p className="text-sm text-red-400">{detailsError}</p> : null}

            <div className="flex items-center justify-between gap-3 border-t border-ink-700 pt-4">
              <Button type="button" variant="ghost" onClick={backToSource} icon={ArrowLeft} disabled={submitting}>
                Back
              </Button>
              <Button type="submit" loading={submitting} disabled={!!detailsError} icon={isManual ? FilePlus2 : Upload}>
                {isManual ? 'Create project' : 'Start import'}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* ---------------------------------------------------------------- */}
      {/* STEP 3 — Importing / Summary */}
      {/* ---------------------------------------------------------------- */}
      {step === 3 ? (
        <div className="card p-5 sm:p-6">
          {/* IMPORTING (non-manual) */}
          {!isManual && importState === 'IMPORTING' ? (
            <div className="flex flex-col items-center justify-center gap-5 py-8 text-center">
              <div className="relative flex h-16 w-16 items-center justify-center">
                <span className="absolute inset-0 animate-ping rounded-full bg-accent-500/20" />
                <Loader2 className="h-10 w-10 animate-spin text-accent-400" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-100">Importing your project…</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Detecting the stack, cataloguing files and preparing for analysis. This usually takes a moment.
                </p>
              </div>
              <div className="w-full max-w-md">
                <ProgressBar value={100} tone="accent" className="animate-pulse" />
              </div>
              {importError ? (
                <p className="text-xs text-yellow-400">Last status check failed ({importError}). Retrying…</p>
              ) : null}
            </div>
          ) : null}

          {/* READY */}
          {importState === 'READY' ? (
            <div className="space-y-5">
              <div className="flex flex-col items-center gap-3 py-4 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full border border-sev-low/40 bg-sev-low/10">
                  <CheckCircle2 className="h-8 w-8 text-sev-low" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-100">
                    {isManual ? 'Project created' : 'Import complete'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-400">
                    {isManual
                      ? 'Your empty project is ready. Import code or add findings whenever you like.'
                      : 'Your project is ready to scan.'}
                  </p>
                </div>
              </div>

              {!isManual ? (
                <div className="rounded-lg border border-ink-700 bg-ink-800/40 px-4 py-1">
                  <StatusRow label="Detected stack">
                    <StackBadge stack={importInfo?.detectedStack} />
                  </StatusRow>
                  <StatusRow label="Files catalogued">
                    {fileCount != null ? (
                      <span className="font-medium text-slate-100">{fileCount.toLocaleString()}</span>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </StatusRow>
                </div>
              ) : null}

              <div className="flex flex-col gap-3 border-t border-ink-700 pt-5 sm:flex-row sm:items-center sm:justify-end">
                <Button
                  as={Link}
                  to={`/projects/${projectId}`}
                  variant="secondary"
                  icon={Folder}
                  className="justify-center"
                >
                  View project
                </Button>
                {!isManual ? (
                  <Button
                    onClick={startFirstScan}
                    loading={startingScan}
                    icon={Rocket}
                    className="justify-center"
                  >
                    Start first scan
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* FAILED */}
          {importState === 'FAILED' ? (
            <div className="flex flex-col items-center gap-4 py-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-sev-critical/40 bg-sev-critical/10">
                <XCircle className="h-8 w-8 text-sev-critical" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-100">Import failed</h2>
                <p className="mt-1 text-sm text-slate-400">{importError || 'Something went wrong during import.'}</p>
              </div>
              <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                <Button onClick={retryImport} icon={RefreshCw} className="justify-center">
                  Retry import
                </Button>
                <Button as={Link} to="/projects" variant="ghost" className="justify-center">
                  Back to projects
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
