// Isometric airliner (3D look), drawn in SVG. It flies nose-first toward the bottom-left.
export default function IsoPlane({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 354 292" aria-hidden focusable="false" style={{ background: 'none' }}>
  <defs>
    <linearGradient id="isoBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff"/><stop offset=".55" stopColor="#ffffff"/><stop offset="1" stopColor="#d6d9ee"/></linearGradient>
  </defs>
  <path d="M78 36L98 32L148 126L108 140Z" fill="#f4f5fc"/>
  <path d="M78 36L84 34L112 134L108 140Z" fill="#dfe2f1"/>
  <path d="M233 42L250 40L258 66L240 80Z" fill="#eceef9"/>
  <path d="M226 106L268 24L298 18L292 62L268 96Z" fill="#e6e8f7"/>
  <path d="M268 24L298 18L297 34L272 40Z" fill="#9ea6d3"/>
  <path d="M226 106L268 24L272 40L240 104Z" fill="#ffffff"/>
  <ellipse cx="84" cy="150" rx="11" ry="6" fill="#cfd3e7"/>
  <path d="M6 214C10 202 22 194 40 186L240 96C262 88 282 86 292 92L297 100C290 108 276 114 262 122L96 218C70 232 40 240 20 235C10 232 4 224 6 214Z" fill="url(#isoBody)"/>
  <path d="M9 224C28 238 64 238 98 219L262 123L267 117L266 129L100 227C66 243 28 245 11 234Z" fill="#1d3e9b"/>
  <path d="M256 100L342 118L322 126L262 110Z" fill="#ffffff"/>
  <path d="M262 110L322 126L324 130L262 114Z" fill="#cfd3e8"/>
  <path d="M126 196L190 184L341 229L318 238L150 209Z" fill="#ffffff"/>
  <path d="M150 209L318 238L321 243L150 215Z" fill="#cdd1e7"/>
  <g transform="rotate(-18 184 229)"><ellipse cx="184" cy="229" rx="21" ry="13" fill="#d4d7ea"/><ellipse cx="168" cy="231" rx="6" ry="10" fill="#7f86ad"/></g>
  <g fill="#8ee0ff"><ellipse cx="97.0" cy="192.0" rx="3.2" ry="4.6" transform="rotate(-18 97.0 192.0)"/><ellipse cx="111.1" cy="186.4" rx="3.2" ry="4.6" transform="rotate(-18 111.1 186.4)"/><ellipse cx="125.2" cy="180.9" rx="3.2" ry="4.6" transform="rotate(-18 125.2 180.9)"/><ellipse cx="139.3" cy="175.3" rx="3.2" ry="4.6" transform="rotate(-18 139.3 175.3)"/><ellipse cx="153.4" cy="169.8" rx="3.2" ry="4.6" transform="rotate(-18 153.4 169.8)"/><ellipse cx="167.6" cy="164.2" rx="3.2" ry="4.6" transform="rotate(-18 167.6 164.2)"/><ellipse cx="181.7" cy="158.7" rx="3.2" ry="4.6" transform="rotate(-18 181.7 158.7)"/><ellipse cx="195.8" cy="153.1" rx="3.2" ry="4.6" transform="rotate(-18 195.8 153.1)"/><ellipse cx="209.9" cy="147.6" rx="3.2" ry="4.6" transform="rotate(-18 209.9 147.6)"/><ellipse cx="224.0" cy="142.0" rx="3.2" ry="4.6" transform="rotate(-18 224.0 142.0)"/></g>
  <path d="M23 196L45 205L42 213L21 205Z" fill="#8ee0ff"/>
  <path d="M70 222L66 232" stroke="#2a2f55" strokeWidth="3"/><circle cx="66" cy="234" r="6" fill="#2a2f55"/>
    </svg>
  )
}