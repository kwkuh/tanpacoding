"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  Info,
  Loader2,
  X,
} from "lucide-react";

// ── Tiny dependency-free toast system (world-class, dash-themed) ─────
// One module-level store; <Toaster/> subscribes. Mirrors the singleton
// pattern used by credits-badge so there's zero extra state lib.

export type ToastVariant = "loading" | "success" | "error" | "info";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastData {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
  action?: ToastAction;
  duration?: number; // ms; 0 / loading = sticky until updated
  createdAt: number;
}

let toasts: ToastData[] = [];
const subs = new Set<() => void>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function emit() {
  subs.forEach((f) => f());
}

function clearTimer(id: string) {
  const t = timers.get(id);
  if (t) {
    clearTimeout(t);
    timers.delete(id);
  }
}

function schedule(t: ToastData) {
  clearTimer(t.id);
  const d =
    t.duration ??
    (t.variant === "loading"
      ? 0
      : t.variant === "error"
        ? 6500
        : 4200);
  if (d > 0) {
    timers.set(
      t.id,
      setTimeout(() => dismiss(t.id), d)
    );
  }
}

function upsert(t: ToastData) {
  const i = toasts.findIndex((x) => x.id === t.id);
  if (i >= 0) toasts = toasts.map((x) => (x.id === t.id ? t : x));
  else toasts = [...toasts, t];
  schedule(t);
  emit();
}

export function dismiss(id: string) {
  clearTimer(id);
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

let n = 0;
function makeId() {
  return `t${Date.now()}_${++n}`;
}

type ShowInput = Omit<ToastData, "id" | "createdAt"> & { id?: string };

export const toast = {
  show(input: ShowInput): string {
    const id = input.id ?? makeId();
    upsert({ ...input, id, createdAt: Date.now() });
    return id;
  },
  success(title: string, opts: Partial<ShowInput> = {}) {
    return toast.show({ ...opts, variant: "success", title });
  },
  error(title: string, opts: Partial<ShowInput> = {}) {
    return toast.show({ ...opts, variant: "error", title });
  },
  info(title: string, opts: Partial<ShowInput> = {}) {
    return toast.show({ ...opts, variant: "info", title });
  },
  loading(title: string, opts: Partial<ShowInput> = {}) {
    return toast.show({ ...opts, variant: "loading", title, duration: 0 });
  },
  update(id: string, patch: Partial<ShowInput>) {
    const cur = toasts.find((t) => t.id === id);
    if (!cur) return toast.show({ variant: "info", title: "", ...patch, id });
    upsert({ ...cur, ...patch, id });
    return id;
  },
  dismiss,
};

const ICON = {
  loading: Loader2,
  success: CheckCircle2,
  error: AlertTriangle,
  info: Info,
} as const;

function ToastRow({ t }: { t: ToastData }) {
  const [leaving, setLeaving] = useState(false);
  const Icon = ICON[t.variant];
  function close() {
    setLeaving(true);
    setTimeout(() => dismiss(t.id), 200);
  }
  return (
    <div
      className={`dash-toast ${leaving ? "dash-toast-out" : "dash-toast-in"}`}
      data-variant={t.variant}
      role="status"
    >
      <span className="dash-toast-ico">
        <Icon className={t.variant === "loading" ? "size-4 animate-spin" : "size-4"} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="dash-toast-title">{t.title}</div>
        {t.description && (
          <div className="dash-toast-desc">{t.description}</div>
        )}
        {t.action && (
          <button
            onClick={() => {
              t.action!.onClick();
              close();
            }}
            className="dash-toast-action"
          >
            {t.action.label}
          </button>
        )}
      </div>
      <button onClick={close} className="dash-toast-x" aria-label="Dismiss">
        <X className="size-3.5" />
      </button>
      {t.variant !== "loading" && (t.duration ?? 1) !== 0 && (
        <span
          className="dash-toast-bar"
          style={{
            animationDuration: `${
              t.duration ?? (t.variant === "error" ? 6500 : 4200)
            }ms`,
          }}
        />
      )}
    </div>
  );
}

export function Toaster() {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((x) => x + 1);
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  }, []);
  if (toasts.length === 0) return null;
  return (
    <div className="dash-toaster" aria-live="polite">
      {toasts.map((t) => (
        <ToastRow key={t.id} t={t} />
      ))}
    </div>
  );
}
