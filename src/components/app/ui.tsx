import type { ButtonHTMLAttributes, ReactNode } from "react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { Colour } from "@/lib/traffic-light";

export const inputCls =
  "h-12 w-full min-w-0 rounded-2xl border border-(--bk-border-strong) bg-(--bk-field) px-4 text-[17px] text-(--bk-ink) outline-hidden placeholder:text-(--bk-muted-soft) focus:border-(--bk-pink)";
export const areaCls =
  "w-full min-w-0 rounded-2xl border border-(--bk-border-strong) bg-(--bk-field) px-4 py-3 text-[17px] leading-snug text-(--bk-ink) outline-hidden placeholder:text-(--bk-muted-soft) focus:border-(--bk-pink)";

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "soft" | "outline" | "danger";
  size?: "lg" | "md" | "sm";
};

export function Btn({ variant = "primary", size = "lg", className, type, ...props }: BtnProps) {
  return (
    <button
      type={type ?? "button"}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 font-extrabold transition active:scale-[0.98] disabled:opacity-50",
        size === "lg" && "h-14 rounded-2xl px-6 text-[18px]",
        size === "md" && "h-11 rounded-xl px-4 text-[16px]",
        size === "sm" && "h-9 rounded-full px-3.5 text-[14px]",
        variant === "primary" && "bg-(--bk-pink) text-(--bk-white)",
        variant === "soft" && "bg-(--bk-pink-soft) text-(--bk-pink-deep)",
        variant === "outline" &&
          "border border-(--bk-border-strong) bg-(--bk-white) text-(--bk-plum)",
        variant === "danger" &&
          "border border-(--bk-red-border) bg-(--bk-red-soft) text-(--bk-red-deep)",
        className,
      )}
      {...props}
    />
  );
}

const DOT: Record<Colour, string> = {
  green: "bg-(--bk-green)",
  orange: "bg-(--bk-orange)",
  red: "bg-(--bk-red)",
  grey: "bg-(--bk-grey)",
};
const DOT_LABEL: Record<Colour, string> = {
  green: "Client rating green",
  orange: "Client rating orange",
  red: "Client rating red",
  grey: "Client rating grey, not enough history",
};

export function Dot({ colour, small }: { colour: Colour; small?: boolean }) {
  return (
    <span
      role="img"
      aria-label={DOT_LABEL[colour]}
      className={cn(
        "inline-block shrink-0 rounded-full",
        small ? "size-2.5" : "size-3.5",
        DOT[colour],
      )}
    />
  );
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("rounded-3xl border border-(--bk-border) bg-(--bk-white) p-4", className)}>
      {children}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[16px] font-extrabold text-(--bk-plum)">{label}</span>
      {children}
      {hint ? <span className="text-[14px] leading-snug text-(--bk-muted)">{hint}</span> : null}
    </label>
  );
}

export function PageTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 pb-1">
      <h1 className="truncate text-[30px] leading-tight font-black text-(--bk-plum)">{title}</h1>
      {action}
    </div>
  );
}

export function Tag({
  tone,
  children,
}: {
  tone: "pink" | "green" | "grey" | "red";
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[13px] font-extrabold",
        tone === "pink" && "bg-(--bk-pink-soft) text-(--bk-pink-deep)",
        tone === "green" &&
          "border border-(--bk-green-border) bg-(--bk-green-soft) text-(--bk-green-deep)",
        tone === "grey" && "bg-(--bk-grey-soft) text-(--bk-muted)",
        tone === "red" && "border border-(--bk-red-border) bg-(--bk-red-soft) text-(--bk-red-deep)",
      )}
    >
      {children}
    </span>
  );
}

export function Choice<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-11 rounded-full border px-4 text-[16px] font-extrabold",
            value === o.value
              ? "border-(--bk-pink) bg-(--bk-pink) text-(--bk-white)"
              : "border-(--bk-border-strong) bg-(--bk-white) text-(--bk-plum)",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border-(--bk-border) bg-(--bk-white) p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] font-nunito"
      >
        <SheetHeader className="p-0 text-left">
          <SheetTitle className="text-[24px] font-black text-(--bk-plum)">{title}</SheetTitle>
          <SheetDescription
            className={cn("text-[15px] text-(--bk-muted)", !description && "sr-only")}
          >
            {description ?? title}
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-4 pt-3 pb-2">{children}</div>
      </SheetContent>
    </Sheet>
  );
}

export function ToggleRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
      <span className="flex min-w-0 flex-col">
        <span className="text-[16px] font-extrabold text-(--bk-plum)">{label}</span>
        {hint ? <span className="text-[14px] leading-snug text-(--bk-muted)">{hint}</span> : null}
      </span>
      {children}
    </div>
  );
}
