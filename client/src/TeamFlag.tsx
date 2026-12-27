type TeamFlagProps = {
  code: string;
};

export default function TeamFlag({ code }: TeamFlagProps) {
  if (code === "IND" || code === "AUS") {
    const shape = "M2 3 Q13 0 24 3 T46 3 V27 Q35 30 24 27 T2 27 Z";
    const clipId = `flag-${code}`;
    return (
      <svg className="team-flag" viewBox="0 0 48 32" aria-hidden="true" focusable="false">
        <defs>
          <clipPath id={clipId}><path d={shape} /></clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          {code === "IND" ? (
            <>
              <path fill="#ff9933" d="M0 0h48v11H0z" />
              <path fill="#fff" d="M0 11h48v10H0z" />
              <path fill="#138808" d="M0 21h48v11H0z" />
              <circle cx="24" cy="16" r="4" fill="none" stroke="#000080" strokeWidth="1" />
              {Array.from({ length: 12 }, (_, i) => (
                <path key={i} d="M24 16v-3.6" stroke="#000080" strokeWidth=".5" transform={`rotate(${i * 30} 24 16)`} />
              ))}
            </>
          ) : (
            <>
              <path fill="#012169" d="M0 0h48v32H0z" />
              <path d="M0 3l20 12M20 3L0 15" stroke="white" strokeWidth="3" />
              <path d="M0 3l20 12M20 3L0 15" stroke="#c8102e" strokeWidth="1" />
              <path d="M10 1v16M0 9h21" stroke="white" strokeWidth="5" />
              <path d="M10 1v16M0 9h21" stroke="#c8102e" strokeWidth="2.6" />
              {[[12, 23, 3], [34, 7, 2], [29, 16, 2], [40, 14, 2], [35, 24, 2], [38, 19, 1]].map(([x, y, r], i) => (
                <path key={i} d={Array.from({ length: 14 }, (_, n) => {
                  const angle = n * Math.PI / 7 - Math.PI / 2;
                  const radius = n % 2 ? r * .45 : r;
                  return `${n ? "L" : "M"}${x + Math.cos(angle) * radius} ${y + Math.sin(angle) * radius}`;
                }).join(" ") + "Z"} fill="white" />
              ))}
            </>
          )}
        </g>
        <path d={shape} fill="none" stroke="#ffffff" strokeOpacity=".35" />
      </svg>
    );
  }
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
