import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  User,
  Mail,
  ShieldCheck,
  KeyRound,
  Lock,
  Building2,
  SlidersHorizontal,
  Save,
  AlertTriangle,
  Trash2,
  Eye,
  EyeOff,
  Info,
  RefreshCw,
  FolderArchive,
  CheckCircle2,
} from 'lucide-react';

import { authApi } from '../api/authApi';
import { workspaceApi } from '../api/workspaceApi';
import { settingsApi } from '../api/settingsApi';
import { errMsg } from '../api/axios';

import { useAuth } from '../hooks/useAuth';
import { useWorkspace } from '../hooks/useWorkspace';
import { useToast } from '../hooks/useToast';

import Button from '../components/ui/Button';
import Card, { CardHeader, CardBody } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Input from '../components/ui/Input';
import { Skeleton } from '../components/ui/LoadingSpinner';

// ---------------------------------------------------------------------------
// Inline helpers
// ---------------------------------------------------------------------------

const ROLE_TONE = {
  OWNER: 'accent',
  ADMIN: 'blue',
  MEMBER: 'neutral',
  VIEWER: 'neutral',
};

function roleLabel(role) {
  if (!role) return 'Member';
  return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
}

function initials(name) {
  if (!name) return '?';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
}

/** Read-only field row used in the Profile section. */
function ReadOnlyField({ icon: Icon, label, value, children }) {
  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex items-center gap-2 rounded-lg border border-ink-700/70 bg-ink-900/60 px-3 py-2.5 text-sm text-slate-200">
        {Icon ? <Icon className="h-4 w-4 shrink-0 text-slate-500" /> : null}
        <span className="min-w-0 flex-1 truncate">{value || <span className="text-slate-500">—</span>}</span>
        {children}
      </div>
    </div>
  );
}

/** Accessible toggle switch used for boolean settings. */
function SettingSwitch({ checked, onChange, disabled = false, label, description, id }) {
  return (
    <label
      htmlFor={id}
      className={`flex items-start justify-between gap-4 rounded-lg border border-ink-700/60 bg-ink-900/40 px-4 py-3 transition-colors ${
        disabled ? 'opacity-80' : 'cursor-pointer hover:border-ink-600 hover:bg-ink-900/70'
      }`}
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-200">{label}</p>
        {description ? <p className="mt-0.5 text-xs text-slate-500">{description}</p> : null}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={!!checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-accent-500/50 focus:ring-offset-2 focus:ring-offset-ink-950 disabled:cursor-not-allowed ${
          checked ? 'bg-accent-500' : 'bg-ink-700'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </label>
  );
}

function NumberSetting({ id, label, description, value, onChange, disabled, min = 1, max, suffix }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type="number"
          className="input"
          value={value}
          min={min}
          max={max}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
        {suffix ? (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">
            {suffix}
          </span>
        ) : null}
      </div>
      {description ? <p className="mt-1 text-xs text-slate-500">{description}</p> : null}
    </div>
  );
}

const TOGGLE_FIELDS = [
  {
    key: 'safeMode',
    label: 'Safe mode',
    description: 'Restrict scans to non-destructive analysis only. Recommended for production targets.',
  },
  {
    key: 'allowSandboxExecution',
    label: 'Allow sandbox execution',
    description: 'Permit generated tests to run inside the isolated sandbox during scans.',
  },
  {
    key: 'allowPatchGeneration',
    label: 'Allow patch generation',
    description: 'Let the engine generate suggested code patches for findings.',
  },
  {
    key: 'allowReportGeneration',
    label: 'Allow report generation',
    description: 'Enable exporting PDF, SARIF, JSON and CSV reports.',
  },
];

const NUMBER_FIELDS = [
  {
    key: 'maxScanDepth',
    label: 'Max scan depth',
    description: 'How deep route/data-flow traversal goes.',
    min: 1,
    max: 50,
  },
  {
    key: 'maxRequestsPerScan',
    label: 'Max requests per scan',
    description: 'Upper bound on dynamic requests issued.',
    min: 1,
    max: 100000,
  },
  {
    key: 'maxScanDurationMinutes',
    label: 'Max scan duration',
    description: 'Scans are halted after this long.',
    min: 1,
    max: 1440,
    suffix: 'min',
  },
];

function SettingsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-56 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function Settings() {
  const toast = useToast();
  const { user, role } = useAuth();
  const { workspace, settings: ctxSettings, refreshSettings, setSettings: setCtxSettings } = useWorkspace();

  const canEditSettings = role === 'OWNER' || role === 'ADMIN';

  // --- Change password ----------------------------------------------------
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [pwdSaving, setPwdSaving] = useState(false);

  const pwdMismatch =
    pwd.confirm.length > 0 && pwd.newPassword.length > 0 && pwd.newPassword !== pwd.confirm;
  const pwdTooShort = pwd.newPassword.length > 0 && pwd.newPassword.length < 8;
  const pwdValid =
    pwd.currentPassword.length > 0 &&
    pwd.newPassword.length >= 8 &&
    pwd.newPassword === pwd.confirm;

  const submitPassword = async (e) => {
    e.preventDefault();
    if (!pwdValid || pwdSaving) return;
    setPwdSaving(true);
    try {
      await authApi.changePassword({
        currentPassword: pwd.currentPassword,
        newPassword: pwd.newPassword,
      });
      toast.success('Password changed');
      setPwd({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setPwdSaving(false);
    }
  };

  // --- Workspace name -----------------------------------------------------
  const [wsName, setWsName] = useState(workspace?.name || '');
  const [wsSaving, setWsSaving] = useState(false);

  useEffect(() => {
    setWsName(workspace?.name || '');
  }, [workspace?.name]);

  const wsDirty = wsName.trim().length > 0 && wsName.trim() !== (workspace?.name || '');

  const submitWorkspace = async (e) => {
    e.preventDefault();
    if (!canEditSettings || !wsDirty || wsSaving) return;
    setWsSaving(true);
    try {
      await workspaceApi.update({ name: wsName.trim() });
      toast.success('Workspace updated');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setWsSaving(false);
    }
  };

  // --- Scan safety settings ----------------------------------------------
  const [settings, setLocalSettings] = useState(ctxSettings || null);
  const [loadingSettings, setLoadingSettings] = useState(!ctxSettings);
  const [settingsError, setSettingsError] = useState(null);
  const [settingsSaving, setSettingsSaving] = useState(false);
  // snapshot of the last persisted settings, to compute dirty state
  const [baseline, setBaseline] = useState(ctxSettings || null);

  const loadSettings = useCallback(async () => {
    setLoadingSettings(true);
    setSettingsError(null);
    try {
      const { settings: s } = await settingsApi.get();
      setLocalSettings(s);
      setBaseline(s);
      setCtxSettings?.(s);
    } catch (err) {
      setSettingsError(errMsg(err));
    } finally {
      setLoadingSettings(false);
    }
  }, [setCtxSettings]);

  useEffect(() => {
    loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateSetting = (key, value) =>
    setLocalSettings((prev) => ({ ...(prev || {}), [key]: value }));

  const settingsDirty = useMemo(() => {
    if (!settings || !baseline) return false;
    const keys = [...TOGGLE_FIELDS, ...NUMBER_FIELDS].map((f) => f.key);
    return keys.some((k) => {
      const a = settings[k];
      const b = baseline[k];
      const av = typeof a === 'number' ? a : a;
      return String(av) !== String(b);
    });
  }, [settings, baseline]);

  const submitSettings = async (e) => {
    e.preventDefault();
    if (!canEditSettings || !settingsDirty || settingsSaving || !settings) return;
    setSettingsSaving(true);
    try {
      const partial = {
        safeMode: !!settings.safeMode,
        allowSandboxExecution: !!settings.allowSandboxExecution,
        allowPatchGeneration: !!settings.allowPatchGeneration,
        allowReportGeneration: !!settings.allowReportGeneration,
        maxScanDepth: clampInt(settings.maxScanDepth, 1, 50, 5),
        maxRequestsPerScan: clampInt(settings.maxRequestsPerScan, 1, 100000, 500),
        maxScanDurationMinutes: clampInt(settings.maxScanDurationMinutes, 1, 1440, 30),
      };
      const { settings: saved } = await settingsApi.update(partial);
      setLocalSettings(saved);
      setBaseline(saved);
      setCtxSettings?.(saved);
      await refreshSettings?.();
      toast.success('Scan safety settings saved');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSettingsSaving(false);
    }
  };

  const resetSettings = () => {
    if (baseline) setLocalSettings(baseline);
  };

  // ------------------------------------------------------------------------
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="section-title text-2xl font-bold text-slate-100">Settings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage your profile, workspace and how ForgeSec runs its security scans.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* ---------------------------------------------------------------- */}
        {/* Profile                                                          */}
        {/* ---------------------------------------------------------------- */}
        <Card className="flex flex-col">
          <CardHeader title="Profile" subtitle="Your account details" icon={User} />
          <CardBody className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent-500/15 text-lg font-semibold text-accent-300 ring-1 ring-accent-500/30">
                {initials(user?.fullName)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-slate-100">
                  {user?.fullName || '—'}
                </p>
                <p className="truncate text-sm text-slate-400">{user?.email || '—'}</p>
              </div>
              <span className="ml-auto">
                <Badge tone={ROLE_TONE[role] || 'neutral'}>{roleLabel(role)}</Badge>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ReadOnlyField icon={User} label="Full name" value={user?.fullName} />
              <ReadOnlyField icon={Mail} label="Email" value={user?.email} />
            </div>

            <ReadOnlyField icon={ShieldCheck} label="Workspace role" value={roleLabel(role)}>
              <Badge tone={ROLE_TONE[role] || 'neutral'} className="ml-auto">
                {role || 'MEMBER'}
              </Badge>
            </ReadOnlyField>

            <p className="flex items-start gap-2 rounded-lg bg-ink-900/50 px-3 py-2 text-xs text-slate-500">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Profile details are managed by your workspace owner. To change your password, use the
              panel on the right.
            </p>
          </CardBody>
        </Card>

        {/* ---------------------------------------------------------------- */}
        {/* Change password                                                  */}
        {/* ---------------------------------------------------------------- */}
        <Card className="flex flex-col">
          <CardHeader title="Change password" subtitle="Keep your account secure" icon={KeyRound} />
          <CardBody>
            <form onSubmit={submitPassword} className="space-y-4">
              <Input
                id="currentPassword"
                label="Current password"
                type={showPwd ? 'text' : 'password'}
                icon={Lock}
                autoComplete="current-password"
                value={pwd.currentPassword}
                onChange={(e) => setPwd((p) => ({ ...p, currentPassword: e.target.value }))}
                placeholder="••••••••"
              />
              <Input
                id="newPassword"
                label="New password"
                type={showPwd ? 'text' : 'password'}
                icon={Lock}
                autoComplete="new-password"
                value={pwd.newPassword}
                onChange={(e) => setPwd((p) => ({ ...p, newPassword: e.target.value }))}
                placeholder="At least 8 characters"
                error={pwdTooShort ? 'Use at least 8 characters' : undefined}
              />
              <Input
                id="confirmPassword"
                label="Confirm new password"
                type={showPwd ? 'text' : 'password'}
                icon={Lock}
                autoComplete="new-password"
                value={pwd.confirm}
                onChange={(e) => setPwd((p) => ({ ...p, confirm: e.target.value }))}
                placeholder="Re-enter new password"
                error={pwdMismatch ? 'Passwords do not match' : undefined}
              />

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="link inline-flex items-center gap-1.5 text-xs"
                >
                  {showPwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {showPwd ? 'Hide passwords' : 'Show passwords'}
                </button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  icon={KeyRound}
                  loading={pwdSaving}
                  disabled={!pwdValid}
                >
                  Update password
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>

        {/* ---------------------------------------------------------------- */}
        {/* Workspace                                                        */}
        {/* ---------------------------------------------------------------- */}
        <Card className="flex flex-col">
          <CardHeader title="Workspace" subtitle="Organization details" icon={Building2} />
          <CardBody>
            <form onSubmit={submitWorkspace} className="space-y-4">
              <Input
                id="workspaceName"
                label="Workspace name"
                icon={Building2}
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                placeholder="Acme Security"
                disabled={!canEditSettings}
                maxLength={120}
              />
              {workspace?.slug ? (
                <div className="text-xs text-slate-500">
                  Slug: <span className="font-mono text-slate-400">{workspace.slug}</span>
                </div>
              ) : null}

              {canEditSettings ? (
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    icon={Save}
                    loading={wsSaving}
                    disabled={!wsDirty}
                  >
                    Save workspace
                  </Button>
                </div>
              ) : (
                <p className="flex items-start gap-2 rounded-lg bg-ink-900/50 px-3 py-2 text-xs text-slate-500">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Only owners and admins can rename the workspace.
                </p>
              )}
            </form>
          </CardBody>
        </Card>

        {/* ---------------------------------------------------------------- */}
        {/* Scan safety settings                                             */}
        {/* ---------------------------------------------------------------- */}
        <Card className="flex flex-col">
          <CardHeader
            title="Scan safety"
            subtitle="Guardrails for the analysis engine"
            icon={SlidersHorizontal}
            action={
              !loadingSettings && settingsError ? (
                <Button variant="ghost" size="sm" icon={RefreshCw} onClick={loadSettings}>
                  Retry
                </Button>
              ) : null
            }
          />
          <CardBody>
            {loadingSettings ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 rounded-lg" />
                ))}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 rounded-lg" />
                  ))}
                </div>
              </div>
            ) : settingsError ? (
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <AlertTriangle className="h-7 w-7 text-amber-400" />
                <p className="text-sm text-slate-300">Couldn't load scan settings.</p>
                <p className="text-xs text-slate-500">{settingsError}</p>
                <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadSettings}>
                  Try again
                </Button>
              </div>
            ) : !settings ? (
              <p className="py-6 text-center text-sm text-slate-500">No settings available.</p>
            ) : (
              <form onSubmit={submitSettings} className="space-y-4">
                {!canEditSettings ? (
                  <p className="flex items-start gap-2 rounded-lg border border-ink-700/60 bg-ink-900/50 px-3 py-2 text-xs text-slate-400">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-400" />
                    These settings are read-only for your role. Ask an owner or admin to change scan
                    guardrails.
                  </p>
                ) : null}

                <div className="space-y-2.5">
                  {TOGGLE_FIELDS.map((f) => (
                    <SettingSwitch
                      key={f.key}
                      id={`setting-${f.key}`}
                      label={f.label}
                      description={f.description}
                      checked={!!settings[f.key]}
                      disabled={!canEditSettings}
                      onChange={(v) => updateSetting(f.key, v)}
                    />
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {NUMBER_FIELDS.map((f) => (
                    <NumberSetting
                      key={f.key}
                      id={`setting-${f.key}`}
                      label={f.label}
                      description={f.description}
                      value={settings[f.key] ?? ''}
                      min={f.min}
                      max={f.max}
                      suffix={f.suffix}
                      disabled={!canEditSettings}
                      onChange={(v) => updateSetting(f.key, v === '' ? '' : Number(v))}
                    />
                  ))}
                </div>

                {canEditSettings ? (
                  <div className="flex items-center justify-end gap-2 border-t border-ink-700/60 pt-4">
                    {settingsDirty ? (
                      <span className="mr-auto inline-flex items-center gap-1.5 text-xs text-amber-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                        Unsaved changes
                      </span>
                    ) : (
                      <span className="mr-auto inline-flex items-center gap-1.5 text-xs text-slate-500">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        All changes saved
                      </span>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={resetSettings}
                      disabled={!settingsDirty || settingsSaving}
                    >
                      Reset
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      icon={Save}
                      loading={settingsSaving}
                      disabled={!settingsDirty}
                    >
                      Save settings
                    </Button>
                  </div>
                ) : null}
              </form>
            )}
          </CardBody>
        </Card>
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Danger zone                                                      */}
      {/* ---------------------------------------------------------------- */}
      <Card className="border-red-500/30">
        <CardHeader
          title="Danger zone"
          subtitle="Destructive actions are handled where they belong"
          icon={AlertTriangle}
        />
        <CardBody className="space-y-3">
          <div className="flex flex-col gap-3 rounded-lg border border-red-500/20 bg-red-500/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-red-500/10 p-2 text-red-400">
                <FolderArchive className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-200">Delete a project</p>
                <p className="text-xs text-slate-500">
                  Archived projects, along with their scans and findings, can be permanently deleted
                  from the Projects page.
                </p>
              </div>
            </div>
            <Button as={Link} to="/projects" variant="danger" size="sm" icon={Trash2} className="shrink-0">
              Go to Projects
            </Button>
          </div>

          <p className="flex items-start gap-2 text-xs text-slate-500">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Workspace deletion is not available in the dashboard. Contact your workspace owner to
            offboard an organization.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// utils
// ---------------------------------------------------------------------------

function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(Math.round(n), min), max);
}
