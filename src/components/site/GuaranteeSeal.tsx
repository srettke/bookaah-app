/** The scalloped edge of the $1,000 guarantee seal, in a 200 × 200 box. */
const EDGE =
  "100.0,0.0 109.5,9.5 120.8,2.2 128.1,13.5 140.7,8.6 145.5,21.2 158.8,19.1 160.9,32.4 174.3,33.1 173.6,46.5 186.6,50.0 183.1,63.0 195.1,69.1 189.0,81.1 199.5,89.5 191.0,100.0 199.5,110.5 189.0,118.9 195.1,130.9 183.1,137.0 186.6,150.0 173.6,153.5 174.3,166.9 160.9,167.6 158.8,180.9 145.5,178.8 140.7,191.4 128.1,186.5 120.8,197.8 109.5,190.5 100.0,200.0 90.5,190.5 79.2,197.8 71.9,186.5 59.3,191.4 54.5,178.8 41.2,180.9 39.1,167.6 25.7,166.9 26.4,153.5 13.4,150.0 16.9,137.0 4.9,130.9 11.0,118.9 0.5,110.5 9.0,100.0 0.5,89.5 11.0,81.1 4.9,69.1 16.9,63.0 13.4,50.0 26.4,46.5 25.7,33.1 39.1,32.4 41.2,19.1 54.5,21.2 59.3,8.6 71.9,13.5 79.2,2.2 90.5,9.5";

const white = { fill: "var(--bk-white)" };
const word = { ...white, fontFamily: "var(--font-nunito)", fontWeight: 900 };

/**
 * The $1,000 first-week guarantee seal. "badge" is the small one beside a line of text, "seal" the large one
 * in the guarantee section, and "stamp" the one tilted on the pricing card. The words next to it
 * say the same, so it's hidden from screen readers.
 */
export function GuaranteeSeal({
  variant,
  size,
  style,
}: {
  variant: "badge" | "seal" | "stamp";
  size: number | string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      aria-hidden="true"
      style={{ flex: "none", ...style }}
    >
      <polygon points={EDGE} style={{ fill: "var(--bk-pink)" }} />
      {variant === "stamp" ? null : (
        <circle
          cx="100"
          cy="100"
          r={variant === "badge" ? 74 : 76}
          fill="none"
          strokeWidth={variant === "badge" ? 5 : 3}
          style={{ stroke: "var(--bk-white)" }}
        />
      )}
      {variant === "badge" ? (
        <text x="100" y="121" textAnchor="middle" fontSize="60" style={word}>
          $1K
        </text>
      ) : (
        <>
          <text
            x="100"
            y={variant === "seal" ? 64 : 72}
            textAnchor="middle"
            fontSize={variant === "seal" ? 13 : 17}
            letterSpacing={variant === "seal" ? 2 : 1}
            style={word}
          >
            {variant === "seal" ? "FIRST WEEK" : "WEEK ONE"}
          </text>
          <text
            x="100"
            y="124"
            textAnchor="middle"
            fontSize={variant === "seal" ? 42 : 56}
            style={word}
          >
            {variant === "seal" ? "$1,000" : "$1K"}
          </text>
          <text
            x="100"
            y="150"
            textAnchor="middle"
            fontSize={variant === "seal" ? 13 : 17}
            letterSpacing={variant === "seal" ? 2 : 1}
            style={word}
          >
            GUARANTEE
          </text>
        </>
      )}
    </svg>
  );
}

/** The guarantee in words, used beside the seal and on the pricing card. */
export const GUARANTEE_LINE =
  "If Bookaah doesn't make you $1,000 in your first week, we'll give you $1,000.";
