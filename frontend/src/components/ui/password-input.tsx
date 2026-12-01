"use client";

import { forwardRef, useRef, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

export const PasswordInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function PasswordInput(props, ref) {
  const [shown, setShown] = useState(false);
  const local = useRef<HTMLInputElement | null>(null);
  return <span className="relative block">
    <input {...props} type={shown ? "text" : "password"}
      className={`w-full rounded-xl border border-subtle bg-transparent p-3 pr-12 ${props.className ?? ""}`}
      ref={node => { local.current = node; if (typeof ref === "function") ref(node); else if (ref) ref.current = node; }} />
    <button type="button" disabled={props.disabled}
      aria-label={`${shown ? "Hide" : "Show"} ${props["aria-label"] ?? "password"}`}
      aria-pressed={shown}
      onClick={() => { setShown(value => !value); local.current?.focus(); }}
      className="absolute inset-y-0 right-0 px-3">
      {shown ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
    </button>
  </span>;
});
