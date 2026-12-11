import { parseFilters, type GroupFilters } from "@/lib/app-types";
import { Field, inputCls } from "./ui";

const WHO = [
  { value: "all", label: "All" },
  { value: "seen", label: "Seen by me" },
  { value: "regulars", label: "Regulars" },
  { value: "not_seen", label: "Not seen yet" },
] as const;
const COLOURS = ["any", "green", "orange", "red", "grey"] as const;

export function ClientFilterBar({
  filters,
  onChange,
  places,
}: {
  filters: GroupFilters;
  onChange: (f: GroupFilters) => void;
  places: string[];
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      <Field label="Who">
        <select
          className={inputCls}
          value={filters.who}
          onChange={(e) => onChange({ ...filters, who: parseFilters({ who: e.target.value }).who })}
        >
          {WHO.map((w) => (
            <option key={w.value} value={w.value}>
              {w.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Where">
        <select
          className={inputCls}
          value={filters.where}
          onChange={(e) => onChange({ ...filters, where: e.target.value })}
        >
          <option value="">Any</option>
          {places.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Client rating">
        <select
          className={inputCls}
          value={filters.colour}
          onChange={(e) =>
            onChange({ ...filters, colour: parseFilters({ colour: e.target.value }).colour })
          }
        >
          {COLOURS.map((c) => (
            <option key={c} value={c}>
              {c === "any" ? "Any" : c[0]?.toUpperCase() + c.slice(1)}
            </option>
          ))}
        </select>
      </Field>
    </div>
  );
}
