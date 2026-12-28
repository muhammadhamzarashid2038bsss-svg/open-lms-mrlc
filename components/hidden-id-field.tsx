"use client";

import { useState } from "react";
import { inputClass, labelClass, secondaryButtonClass } from "@/components/ui";

// Identity numbers stay covered until a director or admin clicks Show.
// A shared office screen should not display them while someone walks past.
export function HiddenIdField({
  name,
  label,
  defaultValue,
}: {
  name: string;
  label: string;
  defaultValue: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label className={labelClass} htmlFor={name}>
        {label}
        <input
          className={inputClass}
          id={name}
          name={name}
          type={shown ? "text" : "password"}
          defaultValue={defaultValue}
          autoComplete="off"
        />
      </label>
      <button className={secondaryButtonClass} type="button" onClick={() => setShown((value) => !value)}>
        {shown ? "Hide" : "Show"}
      </button>
    </div>
  );
}
