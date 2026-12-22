import { type ReactNode } from "react";

interface Props {
  eyebrow: string;
  title: string;
  description?: string;
  right?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, right }: Props) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <div className="text-[10px] font-mono uppercase tracking-[0.28em] text-cyan-300/80">
          {eyebrow}
        </div>
        <h1 className="mt-1 text-[22px] font-semibold tracking-tight text-white">
          {title}
        </h1>
        {description && (
          <p className="mt-0.5 max-w-[640px] text-[12.5px] leading-relaxed text-white/55">
            {description}
          </p>
        )}
      </div>
      {right && <div className="flex items-center gap-2">{right}</div>}
    </div>
  );
}
