"use client";

import type { Ref } from "react";
import {
  Cell,
  Column,
  Row,
  Table as AriaTable,
  TableBody,
  TableHeader,
} from "react-aria-components";
import type { TableProps as AriaTableProps } from "react-aria-components";
import { cx } from "@/utils/cx";

/**
 * Table primitive — built on react-aria-components `Table` for semantic markup,
 * keyboard navigation, row selection and sortable columns.
 *
 * React Aria's `Column`, `Row`, `Cell`, `TableHeader` and `TableBody` are
 * *collection* components: React Aria introspects them at build time, so they
 * can't be wrapped in custom components without losing that behaviour. We
 * therefore re-export them as-is and apply BoardUI styling through scoped CSS
 * keyed on `.bui-table` (see styles/globals.css). Only the root `<Table>` is
 * wrapped — to add the scroll container and the size flag.
 *
 * Sizes: `md` (h-16 rows) and `sm` (h-12 rows), set once via `data-size`.
 *
 * Pair with @tanstack/react-table when you need sorting / filtering /
 * pagination logic (see the advanced Data Table example).
 */

export type TableSize = "sm" | "md";

export interface TableProps extends Omit<AriaTableProps, "className"> {
  size?: TableSize;
  className?: string;
  /** Class for the scroll container that wraps the table. */
  containerClassName?: string;
  ref?: Ref<HTMLTableElement>;
}

export function Table({ size = "md", className, containerClassName, ref, ...props }: TableProps) {
  return (
    <div className={cx("w-full overflow-x-auto", containerClassName)}>
      <AriaTable
        ref={ref}
        {...props}
        className={cx(
          "bui-table w-full border-collapse text-left text-body-regular text-text-primary",
          "[&_th]:bg-background-secondary-default [&_th]:px-5 [&_th]:py-4 [&_th]:text-left [&_th]:text-body-medium [&_th]:text-text-secondary [&_th]:whitespace-nowrap",
          "[&_td]:px-5 [&_td]:py-4 [&_td]:align-middle [&_td]:outline-none",
          "[&_tbody_tr]:border-t [&_tbody_tr]:border-separator-border",
          "[&_tbody_tr[data-selection-mode]]:cursor-pointer [&_tbody_tr[data-hovered]]:bg-background-secondary-hover",
          "[&_tbody_tr[data-selected]]:bg-background-secondary-default [&_tbody_tr[data-selected]]:shadow-[inset_3px_0_0_var(--color-border-focus-ring)]",
          "[&_tr[data-focus-visible]]:outline-2 [&_tr[data-focus-visible]]:outline-offset-[-2px] [&_tr[data-focus-visible]]:outline-border-focus-ring",
          size === "sm" && "bui-table-sm [&_th]:py-3 [&_td]:py-3",
          className,
        )}
      />
    </div>
  );
}

export {
  TableHeader,
  Column as TableColumn,
  TableBody,
  Row as TableRow,
  Cell as TableCell,
};
