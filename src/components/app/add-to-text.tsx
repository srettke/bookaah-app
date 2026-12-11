import { ChevronDown, Plus } from "lucide-react";
import { useEffect, useRef, type RefObject } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useProfile } from "@/hooks/use-app-data";
import { parseTemplates, TEMPLATE_FIELDS } from "@/lib/app-types";
import { insertInto } from "@/lib/compose";

const itemCls =
  "flex cursor-pointer flex-col items-start gap-0.5 rounded-xl px-3 py-2.5 text-[16px] font-extrabold text-(--bk-ink) outline-none focus:bg-(--bk-pink-soft) data-[disabled]:cursor-default data-[disabled]:opacity-60";
const labelCls = "px-3 pt-2 pb-1 text-[13px] font-extrabold tracking-wide text-(--bk-muted)";

/**
 * The little "Add" menu under a text box: drops in one of their saved templates or their profile
 * link where the cursor is. Where the link is handled another way (Message clients adds it as a
 * second text), `onLink` is called instead of putting it in the box.
 */
export function AddToText({
  box,
  value,
  onChange,
  onLink,
  disabled = false,
}: {
  box: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (text: string) => void;
  onLink?: () => void;
  disabled?: boolean;
}) {
  const { data: profile } = useProfile();
  const templates = parseTemplates(profile?.templates);
  const saved = TEMPLATE_FIELDS.filter((f) => templates[f.key].trim());
  const link = (profile?.personal_link ?? "").trim();
  // Where the cursor goes once the menu closes: back in the box after something was added.
  const caret = useRef<number | null>(null);
  // Until they've been in the box, there's no cursor to go by, so things go on the end.
  const touched = useRef(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const mark = () => {
      touched.current = true;
    };
    el.addEventListener("focus", mark);
    return () => el.removeEventListener("focus", mark);
  }, [box]);

  function add(text: string) {
    const el = touched.current ? box.current : null;
    const next = insertInto(value, text, el?.selectionStart, el?.selectionEnd);
    caret.current = next.caret;
    onChange(next.text);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label="Add a template or your profile link"
          className="inline-flex h-9 shrink-0 items-center gap-1 self-start rounded-full bg-(--bk-pink-soft) px-3.5 text-[14px] font-extrabold text-(--bk-pink-deep) disabled:opacity-50"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add
          <ChevronDown className="size-4" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-[min(20rem,calc(100vw-2rem))] rounded-2xl border-(--bk-border) bg-(--bk-white) p-1.5 font-nunito"
        onCloseAutoFocus={(e) => {
          const at = caret.current;
          if (at === null) return;
          caret.current = null;
          e.preventDefault();
          const el = box.current;
          el?.focus();
          el?.setSelectionRange(at, at);
        }}
      >
        <DropdownMenuLabel className={labelCls}>Your profile</DropdownMenuLabel>
        {link ? (
          <DropdownMenuItem className={itemCls} onSelect={() => (onLink ? onLink() : add(link))}>
            Profile link
            <span className="w-full truncate text-[14px] font-bold text-(--bk-muted)">{link}</span>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem className={itemCls} disabled>
            Profile link
            <span className="text-[14px] font-bold text-(--bk-muted)">
              Add it in Settings first
            </span>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator className="my-1 bg-(--bk-hairline)" />
        <DropdownMenuLabel className={labelCls}>Your templates</DropdownMenuLabel>
        {saved.length ? (
          saved.map((f) => (
            <DropdownMenuItem
              key={f.key}
              className={itemCls}
              onSelect={() => add(templates[f.key])}
            >
              {f.label}
              <span className="w-full truncate text-[14px] font-bold text-(--bk-muted)">
                {templates[f.key].trim()}
              </span>
            </DropdownMenuItem>
          ))
        ) : (
          <DropdownMenuItem className={itemCls} disabled>
            None saved yet
            <span className="text-[14px] font-bold text-(--bk-muted)">
              Write them in Settings, under Message templates
            </span>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
