"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import {
  getClinicSettings,
  saveClinicSettings,
} from "@/lib/firestore";
import { fetchMeLimits } from "@/lib/meLimitsClient";
import { uploadLogoToFirebaseStorage } from "@/lib/storage";
import {
  DEFAULT_CLINIC_PREFERENCES,
  DEFAULT_DISCLAIMER,
  type ClinicSettings,
} from "@/types/user";
import type { PdfStyle } from "@/types/program";
import { BrandingSettingsCard } from "@/components/settings/BrandingSettingsCard";
import { PdfDefaultsCard } from "@/components/settings/PdfDefaultsCard";
import { SharingSettingsCard } from "@/components/settings/SharingSettingsCard";
import { AccountUsageCard } from "@/components/settings/AccountUsageCard";
import { PlanBillingCard } from "@/components/settings/PlanBillingCard";
import { fetchBillingStatus } from "@/lib/billingClient";
import type { BillingInfo } from "@/types/user";
import { isDeveloperMode } from "@/lib/developerMode";
import { useIsAdmin } from "@/lib/adminClient";
import Link from "next/link";

type FormState = {
  clinicName: string;
  clinicianName: string;
  logoUrl: string | undefined;
  brandColor: string;
  pdfFooter: string;
  defaultSets: string;
  defaultReps: string;
  defaultFrequency: string;
  defaultDisclaimer: string;
  defaultPdfStyle: PdfStyle;
  defaultShareExpiryDays: number;
  omitHandoutLabelOnShare: boolean;
};

function settingsToForm(s: ClinicSettings): FormState {
  return {
    clinicName: s.clinicName,
    clinicianName: s.clinicianName,
    logoUrl: s.logoUrl,
    brandColor: s.brandColor ?? DEFAULT_CLINIC_PREFERENCES.brandColor,
    pdfFooter: s.pdfFooter ?? DEFAULT_CLINIC_PREFERENCES.pdfFooter,
    defaultSets: s.defaultSets ?? DEFAULT_CLINIC_PREFERENCES.defaultSets,
    defaultReps: s.defaultReps ?? DEFAULT_CLINIC_PREFERENCES.defaultReps,
    defaultFrequency: s.defaultFrequency ?? DEFAULT_CLINIC_PREFERENCES.defaultFrequency,
    defaultDisclaimer: s.defaultDisclaimer,
    defaultPdfStyle: s.defaultPdfStyle ?? DEFAULT_CLINIC_PREFERENCES.defaultPdfStyle,
    defaultShareExpiryDays:
      s.defaultShareExpiryDays ?? DEFAULT_CLINIC_PREFERENCES.defaultShareExpiryDays,
    omitHandoutLabelOnShare:
      s.omitHandoutLabelOnShare ?? DEFAULT_CLINIC_PREFERENCES.omitHandoutLabelOnShare,
  };
}

const EMPTY_FORM: FormState = {
  clinicName: "",
  clinicianName: "",
  logoUrl: undefined,
  brandColor: DEFAULT_CLINIC_PREFERENCES.brandColor,
  pdfFooter: DEFAULT_CLINIC_PREFERENCES.pdfFooter,
  defaultSets: DEFAULT_CLINIC_PREFERENCES.defaultSets,
  defaultReps: DEFAULT_CLINIC_PREFERENCES.defaultReps,
  defaultFrequency: DEFAULT_CLINIC_PREFERENCES.defaultFrequency,
  defaultDisclaimer: DEFAULT_DISCLAIMER,
  defaultPdfStyle: DEFAULT_CLINIC_PREFERENCES.defaultPdfStyle,
  defaultShareExpiryDays: DEFAULT_CLINIC_PREFERENCES.defaultShareExpiryDays,
  omitHandoutLabelOnShare: DEFAULT_CLINIC_PREFERENCES.omitHandoutLabelOnShare,
};

export function SettingsPageClient() {
  const { user, firebaseConfigured, signOutUser } = useAuth();
  const { isAdmin } = useIsAdmin();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [savedSnapshot, setSavedSnapshot] = useState<FormState>(EMPTY_FORM);
  const [logoPreview, setLogoPreview] = useState<string | undefined>();
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoRemoved, setLogoRemoved] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);

  const [usageLoading, setUsageLoading] = useState(true);
  const [userTier, setUserTier] = useState<ClinicSettings["tier"]>("free");
  const [generationLimit, setGenerationLimit] = useState(-1);
  const [generationsUsed, setGenerationsUsed] = useState(0);
  const [pdfExportCount, setPdfExportCount] = useState(0);
  const [billing, setBilling] = useState<BillingInfo | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);

  const uid = user?.uid;

  useEffect(() => {
    if (!uid || !firebaseConfigured) {
      setLoading(false);
      setUsageLoading(false);
      return;
    }
    void getFirebaseAuth()
      ?.currentUser?.getIdToken()
      .then((t) => setIdToken(t ?? null));

    let cancelled = false;
    void (async () => {
      setLoadError(null);
      try {
        const token = await getFirebaseAuth()?.currentUser?.getIdToken();
        const settings = await getClinicSettings(uid);
        if (cancelled) return;
        const f = settingsToForm(settings);
        setForm(f);
        setSavedSnapshot(f);
        setLogoPreview(settings.logoUrl);
        setLogoFile(null);
        setLogoRemoved(false);
        setUserTier(settings.tier);

        const meLimits = await fetchMeLimits();
        if (cancelled) return;
        setGenerationsUsed(meLimits.generationsUsed);
        setPdfExportCount(meLimits.pdfExportCount);
        setGenerationLimit(isDeveloperMode() ? -1 : meLimits.effectiveGenerationLimit);
        setUserTier(meLimits.tier);

        if (token) {
          try {
            const billingStatus = await fetchBillingStatus(token);
            if (cancelled) return;
            setBilling(billingStatus.billing);
            setUserTier(billingStatus.tier);
          } catch {
            // billing optional
          }
        }
      } catch (e) {
        if (!cancelled) {
          setLoadError(
            e instanceof Error ? e.message : "Could not load your settings. Try refreshing.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setUsageLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uid, firebaseConfigured]);

  const isDirty = useMemo(
    () =>
      JSON.stringify(form) !== JSON.stringify(savedSnapshot) ||
      logoFile !== null ||
      logoRemoved,
    [form, savedSnapshot, logoFile, logoRemoved],
  );

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleLogoChange(file: File) {
    setLogoFile(file);
    setLogoRemoved(false);
    const reader = new FileReader();
    reader.onload = () => setLogoPreview(reader.result as string);
    reader.readAsDataURL(file);
  }

  function handleLogoRemove() {
    setLogoFile(null);
    setLogoPreview(undefined);
    setLogoRemoved(true);
    update("logoUrl", undefined);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!uid || !firebaseConfigured) return;
    setSaving(true);
    setSaveStatus("idle");
    setSaveError(null);
    try {
      let finalLogoUrl = logoRemoved ? undefined : form.logoUrl;
      if (logoFile) {
        finalLogoUrl = await uploadLogoToFirebaseStorage(uid, logoFile);
        setLogoFile(null);
      }
      const toSave: Omit<ClinicSettings, "userId" | "tier"> = {
        clinicName: form.clinicName,
        clinicianName: form.clinicianName,
        logoUrl: finalLogoUrl,
        defaultDisclaimer: form.defaultDisclaimer,
        brandColor: form.brandColor,
        pdfFooter: form.pdfFooter,
        defaultSets: form.defaultSets,
        defaultReps: form.defaultReps,
        defaultFrequency: form.defaultFrequency,
        defaultPdfStyle: form.defaultPdfStyle,
        sketchDetail: DEFAULT_CLINIC_PREFERENCES.sketchDetail,
        textDetail: DEFAULT_CLINIC_PREFERENCES.textDetail,
        conservativeMode: DEFAULT_CLINIC_PREFERENCES.conservativeMode,
        defaultShareExpiryDays: form.defaultShareExpiryDays,
        omitHandoutLabelOnShare: form.omitHandoutLabelOnShare,
      };
      await saveClinicSettings(uid, toSave);
      const next = { ...form, logoUrl: finalLogoUrl };
      setForm(next);
      setSavedSnapshot(next);
      setLogoRemoved(false);
      setSaveStatus("saved");
      setTimeout(() => setSaveStatus("idle"), 3000);
    } catch (e) {
      setSaveStatus("error");
      setSaveError(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    await signOutUser();
    router.push("/login");
  }

  if (!firebaseConfigured) {
    return (
      <div className="mx-auto max-w-4xl">
        <PageHeader showAdminLink={isAdmin} />
        <p className="mt-6 rounded-xl border border-border px-4 py-3 text-sm text-ink-muted">
          Configure Firebase to save settings.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl">
        <PageHeader />
        <p className="mt-8 text-sm text-ink-muted">Loading…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader showAdminLink={isAdmin} />

      {loadError && (
        <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {loadError}
        </p>
      )}

      <form onSubmit={handleSave} className="mt-8 space-y-6">
        <BrandingSettingsCard
          clinicName={form.clinicName}
          clinicianName={form.clinicianName}
          logoUrl={form.logoUrl}
          logoPreview={logoPreview}
          brandColor={form.brandColor}
          pdfFooter={form.pdfFooter}
          onClinicName={(v) => update("clinicName", v)}
          onClinicianName={(v) => update("clinicianName", v)}
          onLogoChange={handleLogoChange}
          onLogoRemove={handleLogoRemove}
          onBrandColor={(v) => update("brandColor", v)}
          onPdfFooter={(v) => update("pdfFooter", v)}
        />

        <PdfDefaultsCard
          defaultPdfStyle={form.defaultPdfStyle}
          defaultSets={form.defaultSets}
          defaultReps={form.defaultReps}
          defaultFrequency={form.defaultFrequency}
          defaultDisclaimer={form.defaultDisclaimer}
          onPdfStyle={(v) => update("defaultPdfStyle", v)}
          onSets={(v) => update("defaultSets", v)}
          onReps={(v) => update("defaultReps", v)}
          onFrequency={(v) => update("defaultFrequency", v)}
          onDisclaimer={(v) => update("defaultDisclaimer", v)}
        />

        <SharingSettingsCard
          defaultShareExpiryDays={form.defaultShareExpiryDays}
          omitHandoutLabelOnShare={form.omitHandoutLabelOnShare}
          onExpiryDays={(d) => update("defaultShareExpiryDays", d)}
          onOmitLabelOnShare={(v) => update("omitHandoutLabelOnShare", v)}
        />

        <PlanBillingCard tier={userTier} billing={billing} idToken={idToken} />

        <AccountUsageCard
          tier={userTier}
          generationLimit={generationLimit}
          generationsUsed={generationsUsed}
          pdfExportCount={pdfExportCount}
          loading={usageLoading}
        />

        {/* Save bar */}
        <div className="flex flex-wrap items-center gap-3 pt-2 pb-6">
          <button
            type="submit"
            disabled={saving || !isDirty}
            className="rounded-xl bg-accent px-6 py-2.5 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-40 transition min-h-[44px] sm:min-h-0 w-full sm:w-auto"
          >
            {saving ? "Saving…" : "Save settings"}
          </button>

          {saveStatus === "saved" && (
            <p role="status" aria-live="polite" className="text-sm text-ink-muted">
              Settings saved.
            </p>
          )}
          {saveStatus === "error" && saveError && (
            <p role="alert" className="text-sm text-red-600">
              {saveError}
            </p>
          )}
          {!isDirty && !saving && saveStatus !== "saved" && (
            <p className="text-sm text-ink-muted">Edit a field above to enable save.</p>
          )}

          <div className="flex-1" />

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="rounded-xl border border-border px-4 py-2 text-sm text-ink-muted hover:text-ink hover:bg-paper-elevated transition min-h-[44px] sm:min-h-0"
          >
            Sign out
          </button>
        </div>
      </form>
    </div>
  );
}

function PageHeader({ showAdminLink }: { showAdminLink?: boolean }) {
  return (
    <div className="border-b border-border pb-4">
      <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">Workspace</p>
      <div className="mt-0.5 flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-serif text-2xl font-semibold leading-snug text-ink">Settings</h1>
        {showAdminLink && (
          <Link
            href="/admin"
            className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 transition"
          >
            Admin console
          </Link>
        )}
      </div>
      <p className="mt-2 text-sm text-ink-muted">
        Manage how MoveSketch creates, exports, and presents your exercise programs.
      </p>
      <p className="mt-1 text-xs text-ink-muted">Changes are saved to your clinic profile.</p>
    </div>
  );
}
