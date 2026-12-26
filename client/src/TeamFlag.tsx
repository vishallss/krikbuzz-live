type TeamFlagProps = {
  code: string;
};

export default function TeamFlag({ code }: TeamFlagProps) {
  const hawk = code === "HH";
  const viper = code === "VV";
  return (
    <svg
      className="team-flag"
      viewBox="0 0 48 32"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M2 3 Q13 0 24 3 T46 3 V27 Q35 30 24 27 T2 27 Z"
        fill={hawk ? "#075985" : viper ? "#17633d" : "#46576a"}
        stroke="#ffffff"
        strokeOpacity=".35"
      />
      {hawk ? (
        <path
          d="M7 10 L20 15 L24 9 L28 15 L41 10 L31 20 L26 19 L24 24 L22 19 L17 20 Z"
          fill="#fbbf24"
        />
      ) : viper ? (
        <path
          d="M14 22 C31 25 35 17 23 16 C12 15 14 8 28 9 L33 11 L27 14 L23 12"
          fill="none"
          stroke="#d9f99d"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <text x="24" y="20" textAnchor="middle" fill="white" fontSize="11" fontWeight="bold">
          {code.slice(0, 3)}
        </text>
      )}
    </svg>
  );
}
