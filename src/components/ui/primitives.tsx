"use client";

import { Dialog as DialogPrimitive, Switch as SwitchPrimitive, Tabs as TabsPrimitive } from "radix-ui";
import { Eye, EyeOff, Loader2, X } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode, type ChangeEvent } from "react";
import { capitaliseFirst } from "@/lib/text";
import { cn } from "@/lib/utils";
import { Button } from "./button";

/* ---------------------------------------------------------------- Card */
export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("theme-ivory rounded-[var(--radius-card)] shadow-soft", className)} {...props} />;
}

export function CardHeader({ title, description, action, className }: { title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-4 p-5 pb-0 sm:p-6 sm:pb-0", className)}>
      <div className="min-w-0">
        <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
        {description ? <p className="mt-1 text-sm text-ink-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function CardBody({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("p-5 sm:p-6", className)} {...props} />;
}

/* ---------------------------------------------------------------- Badge */
const BADGE_TONES = {
  neutral: "bg-ink/6 text-ink",
  accent: "bg-accent-soft text-accent-ink",
  coral: "bg-surface-muted text-coral-deep",
  lavender: "bg-sage-soft text-sage-deep",
  mint: "bg-mint text-mint-deep",
  plum: "bg-panel text-cream",
  verified: "bg-iris text-verified",
  warning: "bg-notice text-warning",
  danger: "bg-danger/15 text-danger",
  demo: "bg-notice text-notice-ink border border-notice-line",
} as const;

export function Badge({ tone = "neutral", className, ...props }: ComponentProps<"span"> & { tone?: keyof typeof BADGE_TONES }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold [&_svg]:size-3.5", BADGE_TONES[tone], className)} {...props} />;
}

/* ---------------------------------------------------------------- Form fields */
export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={cn("text-sm font-semibold text-ink", className)} {...props} />;
}

const fieldBase =
  "w-full rounded-2xl border border-ink/25 bg-surface px-4 text-[15px] text-ink placeholder:text-ink-muted/60 transition focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15 disabled:opacity-60 aria-[invalid=true]:border-danger";

/** Kinds of input where changing the first letter would be wrong or impossible. */
const KEEP_AS_TYPED = new Set(["email", "password", "number", "date", "time", "datetime-local", "tel", "url", "file", "checkbox", "radio"]);

/**
 * Starts what someone types with a capital letter. Skipped while a phone keyboard
 * is still composing a word (changing it then garbles the text); the keyboard is
 * asked to capitalise, and the server capitalises what is saved.
 */
function capitalising<E extends HTMLInputElement | HTMLTextAreaElement>(onChange?: (event: ChangeEvent<E>) => void) {
  return (event: ChangeEvent<E>) => {
    const field = event.target;
    const next = capitaliseFirst(field.value);
    if (next !== field.value && !(event.nativeEvent as InputEvent).isComposing) {
      const { selectionStart, selectionEnd } = field;
      field.value = next;
      field.setSelectionRange(selectionStart, selectionEnd);
    }
    onChange?.(event);
  };
}

export function Input({ className, onChange, type = "text", autoCapitalize, ...props }: ComponentProps<"input">) {
  const capital = !KEEP_AS_TYPED.has(type) && autoCapitalize !== "none";
  return <input className={cn(fieldBase, "h-12", className)} type={type} autoCapitalize={capital ? "sentences" : autoCapitalize} onChange={capital ? capitalising(onChange) : onChange} {...props} />;
}

/** Password field with a show/hide button. Hidden by default. */
export function PasswordInput({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  const I = visible ? EyeOff : Eye;
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} autoCapitalize="none" spellCheck={false} className={cn("pr-14", className)} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        aria-controls={props.id}
        className="absolute inset-y-0 right-1.5 my-auto grid size-10 place-items-center rounded-full text-ink-muted transition hover:bg-ink/5 hover:text-ink"
      >
        <I className="size-5" aria-hidden />
      </button>
    </div>
  );
}

export function Textarea({ className, onChange, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(fieldBase, "min-h-24 py-3 leading-relaxed", className)} autoCapitalize="sentences" onChange={capitalising(onChange)} {...props} />;
}

export function NativeSelect({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <select className={cn(fieldBase, "h-12 appearance-none bg-[length:16px] bg-[right_14px_center] bg-no-repeat pr-10", className)} style={{ backgroundColor: "var(--surface)", backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23751c32' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }} {...props}>
      {children}
    </select>
  );
}

/** Label + control + hint/error, wired with aria-describedby for screen readers. */
export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: (props: { id: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode;
}) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("space-y-1.5", className)}>
      {label ? <Label htmlFor={id}>{label}</Label> : null}
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": describedBy })}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------------- Chip (toggle) */
export function Chip({
  selected,
  className,
  children,
  ...props
}: ComponentProps<"button"> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition-all [&_svg]:size-4",
        // Greyed out once the limit is reached, so it is clear nothing more can be picked there.
        "disabled:cursor-not-allowed disabled:border-ink/5 disabled:bg-ink/10 disabled:text-ink-muted disabled:opacity-45 disabled:grayscale",
        selected ? "border-accent-strong bg-accent-strong text-white shadow-soft" : "border-ink/12 bg-surface text-ink hover:border-ink/30",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/* ---------------------------------------------------------------- Switch */
export function Switch({ className, label, description, ...props }: ComponentProps<typeof SwitchPrimitive.Root> & { label?: ReactNode; description?: ReactNode }) {
  const id = useId();
  const control = (
    <SwitchPrimitive.Root
      id={id}
      className={cn(
        "peer relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full bg-ink/15 transition-colors data-[state=checked]:bg-accent-strong disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-5 translate-x-1 rounded-full bg-cream shadow transition-transform data-[state=checked]:translate-x-6" />
    </SwitchPrimitive.Root>
  );
  if (!label) return control;
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-sm font-semibold text-ink">{label}</span>
        {description ? <span className="mt-0.5 block text-sm text-ink-muted">{description}</span> : null}
      </label>
      {control}
    </div>
  );
}

/* ---------------------------------------------------------------- Tabs */
export const Tabs = TabsPrimitive.Root;
export function TabsList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  return <TabsPrimitive.List className={cn("inline-flex rounded-full bg-ink/6 p-1", className)} {...props} />;
}
export function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "rounded-full px-4 py-2 text-sm font-semibold text-ink-muted transition-all data-[state=active]:bg-panel data-[state=active]:text-cream data-[state=active]:shadow-soft",
        className,
      )}
      {...props}
    />
  );
}
export const TabsContent = TabsPrimitive.Content;

/* ---------------------------------------------------------------- Dialog */
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({
  title,
  description,
  children,
  className,
  wide,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
  wide?: boolean;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#35081a]/55 backdrop-blur-sm data-[state=open]:animate-[pop_0.2s]" />
      <DialogPrimitive.Content
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto rounded-t-[var(--radius-panel)] theme-ivory p-6 shadow-lift focus:outline-none sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[var(--radius-panel)]",
          wide ? "sm:max-w-2xl" : "sm:max-w-lg",
          className,
        )}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <DialogPrimitive.Title className="font-display text-xl font-bold text-ink">{title}</DialogPrimitive.Title>
            {description ? <DialogPrimitive.Description className="mt-1 text-sm text-ink-muted">{description}</DialogPrimitive.Description> : <DialogPrimitive.Description className="sr-only">{typeof title === "string" ? title : "Dialog"}</DialogPrimitive.Description>}
          </div>
          <DialogPrimitive.Close asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Close">
              <X />
            </Button>
          </DialogPrimitive.Close>
        </div>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/** Confirmation for destructive actions. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  busy,
  tone = "danger",
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  busy?: boolean;
  tone?: "danger" | "primary";
  children?: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description={description}>
        {children}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={onConfirm} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : null}
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------------------------------------------------------- Feedback */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton rounded-2xl", className)} />;
}

export function Spinner({ className, label = "Loading" }: { className?: string; label?: string }) {
  return (
    <span role="status" className={cn("inline-flex items-center gap-2 text-ink-muted", className)}>
      <Loader2 className="size-5 animate-spin" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function EmptyState({ icon, title, body, action, className }: { icon: ReactNode; title: string; body?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center rounded-[var(--radius-card)] theme-ivory px-6 py-12 text-center", className)}>
      <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent-ink [&_svg]:size-7">{icon}</div>
      <h3 className="font-display text-lg font-bold text-ink">{title}</h3>
      {body ? <p className="mt-2 max-w-sm text-sm text-ink-muted">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/20 bg-danger/15 px-4 py-3 text-sm text-danger">
      <span>{message}</span>
      {onRetry ? (
        <Button size="sm" variant="outline" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function Progress({ value, className, label }: { value: number; className?: string; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} aria-label={label} className={cn("h-2 overflow-hidden rounded-full bg-ink/8", className)}>
      <div className="h-full rounded-full bg-accent-strong transition-all duration-500" style={{ width: `${v}%` }} />
    </div>
  );
}
