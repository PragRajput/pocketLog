import { useId } from "react";

// Same drawing as public/icon.svg, inlined so it never flashes in late.
export function Logo({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 512 512" className={className} role="img" aria-label="Pocketlog">
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7566ff"/><stop offset="1" stopColor="#3a1fc2"/></linearGradient>
        <linearGradient id={`${id}-coin`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe08a"/><stop offset="1" stopColor="#f59e0b"/></linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill={`url(#${id}-bg)`}/>
      <circle cx="256" cy="182" r="104" fill={`url(#${id}-coin)`}/>
      <circle cx="256" cy="182" r="87" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="7"/>
      <path transform="translate(202 112) scale(4.5)" d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3M9 13c6.667 0 6.667-10 0-10" fill="none" stroke="#7c2d12" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M116 226h280a20 20 0 0 1 20 20v78a104 104 0 0 1-104 104H200A104 104 0 0 1 96 324v-78a20 20 0 0 1 20-20z" fill="#fff"/>
      <path d="M188 328l48 46 90-92" fill="none" stroke="#4f46e5" strokeWidth="36" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
