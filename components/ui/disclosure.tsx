"use client";

// A heading that opens and closes the content under it. Closed by default.

import { useState } from "react";
import { ChevronRightIcon } from "./icons";

type Props = { title: string; detail?: React.ReactNode; children: React.ReactNode };

export function Disclosure({ title, detail, children }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex animate-enter flex-col gap-2">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="-mx-2 flex h-8 items-center gap-2 self-start rounded-control px-2 transition-colors duration-150 hover:bg-raised"
      >
        <ChevronRightIcon
          className={`size-3.5 text-ink-faint transition-transform duration-200 ease-out ${open ? "rotate-90" : ""}`}
        />
        <span className="text-title font-semibold">{title}</span>
        {detail !== undefined && <span className="text-ink-faint">{detail}</span>}
      </button>

      {/* Animates open and closed: the grid row grows from 0 to the content's
          height. `inert` keeps closed links out of reach of the Tab key. */}
      <div
        inert={!open}
        className={`grid transition-[grid-template-rows] duration-300 ease-out ${
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="overflow-hidden">{children}</div>
      </div>
    </div>
  );
}
