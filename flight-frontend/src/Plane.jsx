// Big top-down airliner (nose points up). Rotate it with CSS.
export default function Plane({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 200 220" aria-hidden>
      <path className="fp-wing" d="M88 78L8 132V144L88 124Z" />
      <path className="fp-wing" d="M112 78L192 132V144L112 124Z" />
      <path className="fp-wing" d="M90 180L52 204V211L90 202Z" />
      <path className="fp-wing" d="M110 180L148 204V211L110 202Z" />
      <ellipse className="fp-engine" cx="50" cy="106" rx="7" ry="15" />
      <ellipse className="fp-engine" cx="150" cy="106" rx="7" ry="15" />
      <path className="fp-body" d="M100 6C110 6 114 22 114 40V170C114 190 108 206 100 214C92 206 86 190 86 170V40C86 22 90 6 100 6Z" />
      <path className="fp-cockpit" d="M95 20Q100 12 105 20L104 27H96Z" />
      <path className="fp-dots" d="M100 36V170" />
    </svg>
  )
}