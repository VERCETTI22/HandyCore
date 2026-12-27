"use client";

import { Printer } from "lucide-react";
import { buttonClass } from "./ui";

export function PrintButton() {
  return (
    <button type="button" className={buttonClass.primary} onClick={() => window.print()}>
      <Printer className="size-4" aria-hidden />
      Сохранить PDF или напечатать
    </button>
  );
}
