"use client";

import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button, IconButton } from "@/components/ui";
import { cn } from "@/lib/cn";

/** A cell with a local draft, so that partial input (e.g. "1,") is not overwritten while typing. */
function Cell({
  value,
  label,
  wide,
  onChange,
}: {
  value: string;
  label: string;
  wide?: boolean;
  onChange: (v: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <input
      aria-label={label}
      value={draft}
      onChange={(e) => {
        setDraft(e.target.value);
        onChange(e.target.value);
      }}
      className={cn(
        "h-7 min-w-0 rounded-[4px] border border-transparent bg-surface-2 px-1.5 text-xs text-fg",
        "hover:border-line focus:border-accent focus:bg-surface focus:outline-none",
        wide ? "w-full" : "w-[72px]",
      )}
    />
  );
}

/**
 * Grid editor for table, chart and diagram data.
 * `cells` is row-major; when `headerRow` is true, row 0 is the header.
 */
export function DataGrid({
  cells,
  headerRow,
  label,
  onCells,
  onToggleHeader,
  firstColWide = false,
}: {
  cells: string[][];
  headerRow: boolean;
  label: string;
  onCells: (cells: string[][]) => void;
  onToggleHeader?: () => void;
  firstColWide?: boolean;
}) {
  const cols = Math.max(1, ...cells.map((r) => r.length));
  const set = (r: number, c: number, v: string) => {
    const next = cells.map((row) => [...row]);
    while (next[r].length < cols) next[r].push("");
    next[r][c] = v;
    onCells(next);
  };
  const addRow = () => onCells([...cells, Array.from({ length: cols }, () => "")]);
  const addCol = () => onCells(cells.map((r) => [...r, ""]));
  const delRow = () => cells.length > (headerRow ? 2 : 1) && onCells(cells.slice(0, -1));
  const delCol = () => cols > 1 && onCells(cells.map((r) => r.slice(0, -1)));

  return (
    <div className="flex flex-col gap-2">
      <div className="max-h-[240px] overflow-auto rounded-md border border-line">
        <table role="grid" aria-label={label} className="border-separate border-spacing-0">
          <tbody>
            {cells.map((row, r) => (
              <tr key={r}>
                {Array.from({ length: cols }, (_, c) => (
                  <td
                    key={c}
                    className={cn(
                      "border-b border-r border-line p-0.5 last:border-r-0",
                      r === cells.length - 1 && "border-b-0",
                    )}
                  >
                    <Cell
                      value={row[c] ?? ""}
                      label={`${headerRow && r === 0 ? "Заголовок" : "Ячейка"} ${r + 1}:${c + 1}`}
                      wide={firstColWide && c === 0}
                      onChange={(v) => set(r, c, v)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button size="sm" variant="ghost" leftIcon={<Plus />} onClick={addRow}>
          Строка
        </Button>
        <Button size="sm" variant="ghost" leftIcon={<Plus />} onClick={addCol}>
          Столбец
        </Button>
        <IconButton size="sm" label="Удалить строку" onClick={delRow}>
          <Minus />
        </IconButton>
        <IconButton size="sm" label="Удалить столбец" onClick={delCol}>
          <Minus className="rotate-90" />
        </IconButton>
        {onToggleHeader ? (
          <Button size="sm" variant="ghost" onClick={onToggleHeader} className="ml-auto">
            {headerRow ? "Без заголовка" : "С заголовком"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
