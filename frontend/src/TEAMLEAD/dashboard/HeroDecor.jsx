export default function HeroDecor() {
  return (
    <>
      <svg className="hero-decor decor-code" viewBox="0 0 150 180" aria-hidden="true">
        <defs>
          <linearGradient id="code-panel" x2="1" y2="1">
            <stop stopColor="#574789" /><stop offset="1" stopColor="#28244f" />
          </linearGradient>
          <linearGradient id="book-cover" x2="0" y2="1">
            <stop stopColor="#ba75ef" /><stop offset="1" stopColor="#65379d" />
          </linearGradient>
        </defs>
        <g transform="rotate(-8 74 51)">
          <rect x="12" y="9" width="122" height="79" rx="10" fill="url(#code-panel)" stroke="#bb9bff" strokeWidth="2" />
          <path d="M13 28H133" stroke="#ad91ee" opacity=".6" />
          {[23, 32, 41].map((x, i) => <circle key={x} cx={x} cy="19" r="2.8" fill={["#ff9cce", "#e3c9ff", "#a997f4"][i]} />)}
          <path d="M53 43l-12 10 12 10m32-20 12 10-12 10m-9-26-12 33" fill="none" stroke="#ff8bc9" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M25 77h65" stroke="#9077d4" strokeLinecap="round" />
        </g>
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${i === 1 ? 15 : 4} ${147 - i * 15})`}>
            <rect width="105" height="15" rx="4" fill={["#8653c6", "#e98b46", "#7944a8"][i]} />
            <path d="M5 3h76v9H5q4-4 0-9" fill="#ffe0b9" />
            <path d="M9 7h69" stroke="#d5ae8e" />
          </g>
        ))}
      </svg>
      <svg className="hero-decor decor-checklist" viewBox="0 0 150 180" aria-hidden="true">
        <defs>
          <linearGradient id="check-panel" x2="1" y2="1">
            <stop stopColor="#675398" /><stop offset="1" stopColor="#332a59" />
          </linearGradient>
          <linearGradient id="pot" x2="1" y2="1">
            <stop stopColor="#fff0db" /><stop offset="1" stopColor="#bca9b7" />
          </linearGradient>
        </defs>
        <g transform="rotate(9 68 49)">
          <rect x="9" y="10" width="108" height="78" rx="9" fill="url(#check-panel)" stroke="#b499ed" strokeWidth="2" />
          {[27, 48, 69].map((y) => (
            <g key={y}>
              <circle cx="24" cy={y} r="7" fill="#36cf9c" />
              <path d={`M20 ${y}l3 3 5-6`} fill="none" stroke="#e2fff3" strokeWidth="2" strokeLinecap="round" />
              <path d={`M39 ${y - 2}h48m-48 6h32`} stroke="#c2b3e7" strokeWidth="3" strokeLinecap="round" />
            </g>
          ))}
        </g>
        <path d="M130 6l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#ffd27e" />
        <g transform="translate(49 90)">
          <path d="M29 57Q4 42 8 17q23 9 23 38M30 56Q20 25 38 5q12 23-5 52M31 56Q38 24 61 19q-2 25-28 39" fill="#65ac47" />
          <path d="M30 57Q19 40 20 25q17 9 13 32M33 56Q41 37 54 31q-3 18-21 27" fill="#388942" />
          <path d="M12 53h43l-6 28q-15 5-31 0z" fill="url(#pot)" />
          <ellipse cx="33.5" cy="53" rx="21.5" ry="5" fill="#e8d8ce" />
        </g>
      </svg>
    </>
  );
}
