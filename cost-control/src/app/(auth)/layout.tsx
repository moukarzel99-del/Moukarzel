import { Logo } from "@/components/Logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Logo />
        <main className="mx-auto my-auto w-full max-w-md py-10">{children}</main>
      </div>
      <SCurve />
    </div>
  );
}

/** The curve every project follows: slow start, steep middle, slow end. Only a drawing, no figures. */
function SCurve() {
  return (
    <div aria-hidden className="relative hidden overflow-hidden bg-brand-dark lg:block">
      <svg viewBox="0 0 600 600" preserveAspectRatio="none" className="absolute inset-0 size-full">
        {[1, 2, 3, 4, 5].map((n) => (
          <path key={n} d={`M0 ${n * 100}H600M${n * 100} 0V600`} stroke="white" strokeOpacity="0.09" vectorEffect="non-scaling-stroke" />
        ))}
        <path
          d="M0 560C210 545 235 470 310 320S420 80 600 62"
          fill="none"
          stroke="white"
          strokeOpacity="0.55"
          strokeWidth="2"
          strokeDasharray="7 7"
          vectorEffect="non-scaling-stroke"
        />
        <path d="M0 560C190 550 235 500 300 376" fill="none" stroke="#f2b84b" strokeWidth="4" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="absolute top-10 left-10 grid gap-2 text-sm text-white/85">
        <span className="flex items-center gap-3">
          <span className="w-8 border-t-2 border-dashed border-white/70" /> Planned
        </span>
        <span className="flex items-center gap-3">
          <span className="w-8 border-t-4 border-[#f2b84b]" /> Spent so far
        </span>
      </div>
    </div>
  );
}
