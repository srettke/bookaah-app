import { Search } from "lucide-react";

import { inputCls } from "./ui";

/** The key above a client list: what the blue and black outlines mean. */
export function ClientKey() {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] font-bold text-(--bk-muted)">
      <span className="inline-flex items-center gap-1.5">
        <span className="size-4 rounded-md border-2 border-(--bk-blue-border) bg-(--bk-blue-soft)" />
        Booked or seen before
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-4 rounded-md border-2 border-(--bk-ink)" />
        Blocked
      </span>
    </p>
  );
}

export function SearchBox({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="relative block">
      <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-(--bk-muted)" />
      <input
        type="search"
        className={`${inputCls} pl-11`}
        placeholder="Search name, number or text"
        aria-label="Search name, number or text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
