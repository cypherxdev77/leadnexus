"use client";

import { T } from "@/lib/theme";
import type { ButtonHTMLAttributes, ReactNode } from "react";

interface IconBtnProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> {
  icon: ReactNode;
  danger?: boolean;
}

export default function IconBtn({ icon, danger, ...props }: IconBtnProps) {
  return (
    <button
      type="button"
      className="flex items-center justify-center rounded-md border transition-[border-color] w-7 h-7"
      style={{
        background: "transparent",
        borderColor: T.b2,
        color: danger ? T.redText : T.t2,
      }}
      {...props}
    >
      {icon}
    </button>
  );
}
