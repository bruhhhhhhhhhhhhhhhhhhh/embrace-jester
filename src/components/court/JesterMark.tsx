interface JesterMarkProps {
  className?: string;
  /** colour of the hat */
  ink?: string;
  /** colour of the bells */
  bell?: string;
  /** colour cut out of the band (the ground behind the mark) */
  ground?: string;
  title?: string;
}

/** The Embrace Jester mark: a three-horn jester hat with bells. Same drawing as the Drop 01 print files. */
const JesterMark = ({
  className,
  ink = "currentColor",
  bell = "#c8102e",
  ground = "#0b0b0b",
  title,
}: JesterMarkProps) => (
  <svg
    className={className}
    viewBox="-14 -6 228 206"
    role={title ? "img" : undefined}
    aria-label={title}
    aria-hidden={title ? undefined : true}
  >
    <path d="M58 130 C50 76 22 54 2 74 C26 68 50 88 86 130 Z" fill={ink} />
    <path d="M142 130 C150 76 178 54 198 74 C174 68 150 88 114 130 Z" fill={ink} />
    <path d="M74 130 C74 80 84 40 100 10 C116 40 126 80 126 130 Z" fill={ink} />
    <circle cx="2" cy="76" r="11" fill={bell} />
    <circle cx="100" cy="8" r="11" fill={bell} />
    <circle cx="198" cy="76" r="11" fill={bell} />
    <rect x="40" y="128" width="120" height="24" fill={ink} />
    <path d="M60 140 l8 -8 8 8 -8 8z M92 140 l8 -8 8 8 -8 8z M124 140 l8 -8 8 8 -8 8z" fill={ground} />
    <path d="M40 152 L52 180 L64 158 L76 188 L88 158 L100 194 L112 158 L124 188 L136 158 L148 180 L160 152Z" fill={ink} />
  </svg>
);

export default JesterMark;
