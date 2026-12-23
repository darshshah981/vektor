import { useState } from "react";
import { ScanLine, ChevronDown } from "lucide-react";
import { muscles, type Twin } from "@/lib/types";
type Part = [number, string];
const base: Part[] = [
  [
    -1,
    "M80 3Q66 3 66 17L67 24Q62 21 66 31L68 32L70 39L80 47V3 M71 38L69 49L52 57L40 62Q29 67 31 85L26 106L23 119Q16 125 14 144L9 165L3 174L1 185Q3 188 7 179L6 196L10 201L17 195L20 184L20 168L34 143L39 125L47 103L50 96L56 130L52 150Q43 184 50 217L54 235L53 251Q47 270 56 299L61 327L56 342L49 352Q48 357 57 357L74 352L75 335L71 307L75 279L72 250L75 221L80 183V42",
  ],
  [
    6,
    "M25 119Q16 125 15 144L11 164L17 156L28 128Z M31 120L21 154L18 166L24 158Q42 132 37 121Z",
  ],
  [
    17,
    "M55 256Q46 276 61 310L60 291L58 269Z M69 256Q79 277 68 303L63 323L64 281Z",
  ],
];
const front: Part[] = [
  [7, "M70 46L54 56L46 61L72 58Z"],
  [1, "M53 60Q30 58 31 89L42 82Q44 71 57 64Z"],
  [2, "M33 71L29 91L34 87L42 73L48 64Z"],
  [0, "M78 63Q57 56 48 72L45 83Q65 98 78 86Z M78 89L60 93L48 88L54 94L68 96Z"],
  [4, "M42 84Q30 89 28 114L34 118Q47 108 46 91Z M45 100L38 116L43 111Z"],
  [5, "M29 92L24 115L28 109L33 89Z"],
  [9, "M48 91L54 111L57 97Z"],
  [
    12,
    "M55 96L65 101L62 108L55 103Z M55 106L64 111L64 118L56 114Z M56 117L64 121L64 137L54 130Z M54 133L65 141L72 158L52 143Z",
  ],
  [
    11,
    "M78 96L68 98L66 108L78 107Z M78 110L66 111L66 121L78 120Z M78 123L66 124L67 135L78 134Z M78 137L68 138L73 154L79 161Z",
  ],
  [15, "M56 150L79 172L74 206L70 183Z M62 151L78 164L79 169Z"],
  [
    14,
    "M52 151Q43 184 52 219L56 229L54 195L57 161Z M57 159Q73 183 61 227Q51 203 57 159Z M72 194L65 221Q62 235 70 235Q77 228 72 194Z M54 225L59 238L61 236Z",
  ],
  [17, "M56 251L64 257L63 302L57 275Z"],
];
const back: Part[] = [
  [7, "M79 45L71 41L68 52L48 61L63 69L79 100Z"],
  [3, "M49 61Q29 61 32 87L43 80L57 70Z"],
  [2, "M33 70L29 89L33 85L39 66Z"],
  [8, "M59 69L44 82L70 88Z M46 85L66 90L75 100L56 97Z"],
  [
    5,
    "M43 82Q32 85 30 100L33 112L38 101L39 114Q49 97 43 82Z M29 92L25 113L29 118L31 106Z",
  ],
  [9, "M49 91Q54 114 58 126L73 139L69 111L76 103L59 98Z"],
  [10, "M78 102L71 111L76 147L79 153Z M59 129L74 142L78 158L64 145Z"],
  [12, "M56 121L54 144L62 140Z"],
  [13, "M54 146Q45 160 50 178Q64 189 78 177L78 161L64 143Z"],
  [15, "M78 180L70 185L75 216Z"],
  [
    16,
    "M50 180L56 185L58 215L55 237Q47 206 50 180Z M59 185L68 185L72 221L68 236L63 215Z M60 218L63 226L58 239Z",
  ],
  [
    17,
    "M60 248Q50 261 55 284L62 291L64 277Z M66 248L64 279L68 292Q80 284 71 257Z",
  ],
];
const colors = ["#ff5169", "#ffb431", "#3bc5ff", "#b6f957"];
const color = (n: number) => (n < 60 ? 0 : n < 76 ? 1 : n < 88 ? 2 : 3);
export default function Body({ t }: { t: Twin }) {
  const [selected, select] = useState(0),
    [hover, focus] = useState<number | null>(null);
  const active = hover ?? selected,
    s = t.local[active],
    ink = colors[color(s.readiness)];
  return (
    <section className="panel twin">
      <div className="row">
        <h2>
          <ScanLine />
          Digital twin
        </h2>
        <span className="tag">18 MUSCLE GROUPS</span>
      </div>
      <div className="scan">
        {[front, back].map((parts, i) => (
          <div key={i}>
            <svg
              viewBox="0 0 160 364"
              onMouseLeave={() => focus(null)}
              aria-label={i ? "Back musculature" : "Front musculature"}
            >
              <defs>
                {[...colors, "#475365"].map((c, k) => (
                  <linearGradient key={k} id={"m" + i + k}>
                    <stop stopColor={c} stopOpacity=".53" />
                    <stop offset=".45" stopColor={c} />
                    <stop offset="1" stopColor={c} stopOpacity=".72" />
                  </linearGradient>
                ))}
              </defs>
              {[false, true].map((mirror) => (
                <g
                  key={+mirror}
                  transform={mirror ? "translate(160 0) scale(-1 1)" : ""}
                >
                  {[...base, ...parts].map(([g, d], j) => (
                    <path
                      key={j}
                      d={d}
                      fill={
                        "url(#m" +
                        i +
                        (g < 0 ? 4 : color(t.local[g].readiness)) +
                        ")"
                      }
                      stroke={active === g ? "white" : "#0b1016"}
                      strokeWidth={active === g ? 1.3 : 1.05}
                      opacity={
                        g < 0 ? 0.63 : hover !== null && active !== g ? 0.55 : 1
                      }
                      onMouseEnter={() => focus(g < 0 ? null : g)}
                      onClick={() => g >= 0 && select(g)}
                      style={{
                        cursor: g < 0 ? "default" : "pointer",
                        transition: "opacity .2s",
                      }}
                    >
                      {g >= 0 && (
                        <title>
                          {muscles[g] +
                            " · " +
                            Math.round(t.local[g].readiness) +
                            "%"}
                        </title>
                      )}
                    </path>
                  ))}
                  <path
                    d="M70 39L78 52L76 59L63 56M60 326L66 332L71 304M55 238L61 247L70 241M10 170L15 176L13 192M80 6L80 41"
                    stroke="#111924"
                    fill="none"
                  />
                </g>
              ))}
            </svg>
            <span className="micro">{i ? "POSTERIOR" : "ANTERIOR"}</span>
          </div>
        ))}
      </div>
      <div className="legend justify-center">
        {["Ready", "Balanced", "Strained", "Fatigued"].map((l, i) => (
          <span key={l}>
            <i style={{ background: colors[3 - i] }} />
            {l}
          </span>
        ))}
      </div>
      <div className="muscle row">
        <label>
          <b>{muscles[active]}</b>
          <ChevronDown size={15} />
          <select
            aria-label="Muscle group"
            value={selected}
            onChange={(e) => select(+e.target.value)}
          >
            {muscles.map((m, i) => (
              <option value={i} key={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <div className="track">
          <div style={{ background: ink, width: s.readiness + "%" }} />
        </div>
        <strong style={{ color: ink }}>{Math.round(s.readiness)}%</strong>
      </div>
    </section>
  );
}
