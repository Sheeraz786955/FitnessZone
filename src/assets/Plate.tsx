import { useApp } from "../stores/app";
export function Plate() {
  return (
    <svg className="plate" viewBox="0 0 620 500" aria-hidden="true">
      <defs>
        <linearGradient id="metal" x2="0.3" y2="1">
          <stop stopColor="#b5d9ff" />
          <stop offset=".09" stopColor="#3569b9" />
          <stop offset=".3" stopColor="#0b1935" />
          <stop offset=".48" stopColor="#2a4f89" />
          <stop offset=".65" stopColor="#0a1429" />
          <stop offset="1" stopColor="#02030a" />
        </linearGradient>
        <linearGradient id="face" x2=".8" y2="1">
          <stop stopColor="#567bb0" />
          <stop offset=".35" stopColor="#192c50" />
          <stop offset=".7" stopColor="#0a1122" />
          <stop offset="1" stopColor="#050813" />
        </linearGradient>
        <radialGradient id="blue">
          <stop stopColor="#328bff" />
          <stop offset=".7" stopColor="#1344d4" />
          <stop offset="1" stopColor="#062584" />
        </radialGradient>
        <path id="arc" d="M-143 0 A143 143 0 0 1 143 0" />
        <filter id="grain">
          <feTurbulence
            baseFrequency=".75"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
      </defs>
      <g transform="translate(310 250) rotate(29) scale(.77 1) skewY(-10)">
        {[85, 0].map((x) => (
          <g key={x} transform={"translate(" + x + " 0)"}>
            {Array.from({ length: 70 }, (_, i) => (
              <circle key={i} cx={69 - i} r="210" fill="url(#metal)" />
            ))}
            <circle
              r="210"
              fill="url(#face)"
              stroke="#77baff"
              strokeWidth="2"
            />
            <circle r="196" fill="none" stroke="#03091a" strokeWidth="7" />
            <circle
              r="185"
              fill="url(#blue)"
              stroke="#60a5fa"
              strokeWidth="4"
            />
            <circle
              r="112"
              fill="url(#face)"
              stroke="#061451"
              strokeWidth="8"
            />
            {[0, 180].map((a) => (
              <g
                key={a}
                transform={"rotate(" + a + ")"}
                fill="#e6efff"
                fontWeight="900"
                textAnchor="middle"
              >
                <text fontSize="39" letterSpacing="5">
                  <textPath href="#arc" startOffset="50%">
                    {useApp
                      .getState()
                      .data!.settings.gymName.split(" ")[0]
                      .toUpperCase()
                      .slice(0, 10)}
                  </textPath>
                </text>
                <text x="148" fontSize="32">
                  20
                </text>
                <text x="148" y="23" fontSize="18">
                  KG
                </text>
              </g>
            ))}
            <circle r="85" fill="url(#metal)" />
            <circle r="80" fill="url(#face)" />
            <circle
              r="53"
              fill="url(#metal)"
              stroke="#accfff"
              strokeWidth="2"
            />
            <circle r="39" fill="#030610" />
            <circle
              r="208"
              filter="url(#grain)"
              opacity=".11"
              style={{ clipPath: "circle(50%)" }}
            />
          </g>
        ))}
      </g>
    </svg>
  );
}
