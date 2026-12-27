import { useEffect, useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sun, Moon, Check, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/Tabs";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useToast } from "@/context/UIContext";
import { authApi } from "@/api/auth";
import { cn } from "@/lib/utils";

function FieldLabel({ htmlFor, children }) {
  return (
    <label htmlFor={htmlFor} className="text-xs font-medium text-[var(--ink-muted)] mb-1.5 block">
      {children}
    </label>
  );
}

function ProfileSection() {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user?.name || "");
  const [saving, setSaving] = useState(false);
  const nameId = useId();
  const emailId = useId();

  useEffect(() => {
    setName(user?.name || "");
  }, [user?.name]);

  const dirty = name.trim() !== (user?.name || "") && name.trim().length > 0;

  async function onSave(e) {
    e.preventDefault();
    if (!dirty) return;
    setSaving(true);
    try {
      await updateProfile({ name: name.trim() });
      toast.success("Profile updated");
    } catch (err) {
      toast.error("Couldn't update profile", err?.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card padding="lg" className="max-w-2xl">
      <CardHeader>
        <div>
          <CardTitle className="text-base">Profile</CardTitle>
          <CardDescription className="mt-1">
            Your display name appears on the dashboard greeting and on your resumes.
          </CardDescription>
        </div>
      </CardHeader>

      <form onSubmit={onSave} className="space-y-4">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-full bg-[var(--accent-soft)] text-[var(--accent-strong)] font-semibold flex items-center justify-center text-lg ring-2 ring-[var(--surface)] shrink-0 overflow-hidden">
            {user?.avatar ? (
              <img src={user.avatar} alt={user?.name} className="w-full h-full object-cover" />
            ) : (
              (user?.name?.[0] || "?").toUpperCase()
            )}
          </div>
          <div className="text-xs text-[var(--ink-muted)]">
            {user?.avatar ? (
              <span>Profile picture synced with your {user.authProvider === "google" ? "Google" : user.authProvider === "github" ? "GitHub" : "OAuth"} account.</span>
            ) : (
              <span>Avatar is generated from your initial.</span>
            )}
          </div>
        </div>

        <div>
          <FieldLabel htmlFor={nameId}>Full name</FieldLabel>
          <Input
            id={nameId}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            placeholder="Your name"
          />
        </div>

        <div>
          <FieldLabel htmlFor={emailId}>Email</FieldLabel>
          <Input id={emailId} value={user?.email || ""} disabled />
          <p className="text-[11px] text-[var(--ink-muted)] mt-1.5">
            Email changes aren&apos;t supported yet.
          </p>
        </div>

        <div className="flex justify-end pt-2">
          <Button type="submit" disabled={!dirty || saving}>
            {saving ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function ThemeOption({ value, label, icon: Icon, current, onSelect }) {
  const active = current === value;
  return (
    <button
      type="button"
      onClick={() => onSelect(value)}
      className={cn(
        "relative flex-1 flex flex-col items-start gap-3 p-4 rounded-2xl border text-left transition-all cursor-pointer",
        active
          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
          : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-2)]"
      )}
    >
      <div
        className={cn(
          "h-9 w-9 rounded-xl flex items-center justify-center",
          active
            ? "bg-[var(--accent-strong)] text-white"
            : "bg-[var(--surface-2)] text-[var(--ink-muted)]"
        )}
      >
        <Icon size={16} />
      </div>
      <div>
        <div className="text-sm font-semibold text-[var(--ink)]">{label}</div>
        <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">
          {value === "light" ? "Soft, airy, sage tones" : "Calm, low-glare night"}
        </div>
      </div>
      {active && (
        <span className="absolute top-3 right-3 h-5 w-5 rounded-full bg-[var(--accent-strong)] text-white flex items-center justify-center">
          <Check size={12} />
        </span>
      )}
    </button>
  );
}

function AppearanceSection() {
  const { theme, setTheme } = useTheme();
  return (
    <Card padding="lg" className="max-w-2xl">
      <CardHeader>
        <div>
          <CardTitle className="text-base">Appearance</CardTitle>
          <CardDescription className="mt-1">
            Pick a theme. Your choice is remembered on this device.
          </CardDescription>
        </div>
      </CardHeader>

      <div className="flex gap-3">
        <ThemeOption
          value="light"
          label="Light"
          icon={Sun}
          current={theme}
          onSelect={setTheme}
        />
        <ThemeOption
          value="dark"
          label="Dark"
          icon={Moon}
          current={theme}
          onSelect={setTheme}
        />
      </div>
    </Card>
  );
}

function PasswordSection() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  const curId = useId();
  const nextId = useId();
  const confirmId = useId();

  const needsCurrentPassword = user?.hasPassword ?? user?.authProvider === "local";
  const newTooShort = newPassword.length > 0 && newPassword.length < 8;
  const mismatch = confirm.length > 0 && confirm !== newPassword;
  const canSubmit =
    (!needsCurrentPassword || currentPassword.length > 0) &&
    newPassword.length >= 8 &&
    confirm === newPassword &&
    !saving;

  async function onSubmit(e) {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    try {
      const res = await authApi.changePassword({
        ...(needsCurrentPassword ? { currentPassword } : {}),
        newPassword,
      });
      if (res?.token) {
        try {
          localStorage.setItem("scanmycv_token", res.token);
        } catch {
          /* ignore storage errors */
        }
      }
      await refresh();
      toast.success(needsCurrentPassword ? "Password changed" : "Password set");
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      toast.error("Couldn't update password", err?.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card padding="lg" className="max-w-2xl">
      <CardHeader>
        <div>
          <CardTitle className="text-base">
            {needsCurrentPassword ? "Password" : "Set a Password"}
          </CardTitle>
          <CardDescription className="mt-1">
            {needsCurrentPassword
              ? "Use at least 8 characters. Mix letters, numbers, and a symbol for a stronger password."
              : "Add an optional email password as a backup alongside your OAuth sign-in."}
          </CardDescription>
        </div>
      </CardHeader>

      <form onSubmit={onSubmit} className="space-y-4">
        {needsCurrentPassword && (
          <div>
            <FieldLabel htmlFor={curId}>Current password</FieldLabel>
            <Input
              id={curId}
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrent(e.target.value)}
              autoComplete="current-password"
            />
          </div>
        )}

        <div>
          <FieldLabel htmlFor={nextId}>New password</FieldLabel>
          <Input
            id={nextId}
            type="password"
            value={newPassword}
            onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password"
          />
          {newTooShort && (
            <p className="text-[11px] text-[var(--danger)] mt-1.5">
              Needs to be at least 8 characters.
            </p>
          )}
        </div>

        <div>
          <FieldLabel htmlFor={confirmId}>Confirm new password</FieldLabel>
          <Input
            id={confirmId}
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
          />
          {mismatch && (
            <p className="text-[11px] text-[var(--danger)] mt-1.5">
              Passwords don&apos;t match.
            </p>
          )}
        </div>

        <div className="flex justify-end pt-2">
          <Button type="submit" disabled={!canSubmit}>
            {saving
              ? "Saving..."
              : needsCurrentPassword
                ? "Update password"
                : "Set password"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function DangerZoneSection() {
  const { deleteAccount } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const deleteInputId = useId();

  async function onDelete(e) {
    e.preventDefault();
    if (confirmText.trim().toUpperCase() !== "DELETE") return;
    setDeleting(true);
    try {
      await deleteAccount();
      toast.info("Account deleted");
      nav("/", { replace: true });
    } catch (err) {
      toast.error("Couldn't delete account", err?.message);
      setDeleting(false);
    }
  }

  return (
    <Card padding="lg" className="max-w-2xl border-[var(--danger)]/30">
      <CardHeader>
        <div>
          <CardTitle className="text-base text-[var(--danger)]">Delete Account</CardTitle>
          <CardDescription className="mt-1">
            Permanently remove your profile, uploaded resumes, version history, and AI analyses.
          </CardDescription>
        </div>
      </CardHeader>

      {!confirmOpen ? (
        <Button
          type="button"
          variant="outline"
          className="text-[var(--danger)] border-[var(--danger)]/40 hover:bg-[var(--danger)]/10"
          onClick={() => setConfirmOpen(true)}
        >
          <Trash2 size={14} /> Delete my account
        </Button>
      ) : (
        <form onSubmit={onDelete} className="space-y-3 pt-1">
          <FieldLabel htmlFor={deleteInputId}>
            Type <span className="font-mono font-semibold text-[var(--ink)]">DELETE</span> to confirm permanent removal
          </FieldLabel>
          <Input
            id={deleteInputId}
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="DELETE"
            autoComplete="off"
          />
          <div className="flex items-center gap-2 pt-1">
            <Button
              type="submit"
              disabled={confirmText.trim().toUpperCase() !== "DELETE" || deleting}
              className="bg-[var(--danger)] text-white hover:opacity-90"
            >
              {deleting ? "Deleting..." : "Confirm permanent deletion"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={deleting}
              onClick={() => {
                setConfirmOpen(false);
                setConfirmText("");
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

export default function Settings() {
  const [tab, setTab] = useState("profile");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your account, look & feel, and password."
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="appearance">Appearance</TabsTrigger>
          <TabsTrigger value="password">Password</TabsTrigger>
        </TabsList>

        <div className="mt-6 space-y-6">
          <TabsContent value="profile">
            <div className="space-y-6">
              <ProfileSection />
              <DangerZoneSection />
            </div>
          </TabsContent>
          <TabsContent value="appearance">
            <AppearanceSection />
          </TabsContent>
          <TabsContent value="password">
            <PasswordSection />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
