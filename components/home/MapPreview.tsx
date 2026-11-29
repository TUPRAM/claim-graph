/**
 * A small, static drawing of an argument map, in the same arrangement the
 * workspace uses: the question on top, claims left, counterclaims right,
 * evidence beneath, the open question beside the question.
 *
 * With `skeleton`, the cards are empty and pulse gently. That version is the
 * loading screen shown while a workspace is being opened or created.
 */

type Kind = "question" | "open" | "for" | "against" | "evidence";

interface PreviewCard {
  id: string;
  kind: Kind;
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
}

const CARDS: PreviewCard[] = [
  { id: "q", kind: "question", x: -220, y: -136, w: 440, h: 136, title: "Should cities ban cars downtown?" },
  { id: "gap", kind: "open", x: 268, y: -136, w: 280, h: 136, title: "Outcome depends on transit, freight, and exemptions" },
  { id: "air", kind: "for", x: -720, y: 128, w: 300, h: 132, title: "Car-free zones can improve local air quality" },
  { id: "foot", kind: "for", x: -376, y: 128, w: 300, h: 132, title: "Walkable centers can increase foot traffic" },
  { id: "retail", kind: "against", x: 76, y: 128, w: 300, h: 132, title: "Some retailers lose convenience-driven customers" },
  { id: "spill", kind: "against", x: 420, y: 128, w: 300, h: 132, title: "Traffic may shift to nearby streets" },
  { id: "eair", kind: "evidence", x: -680, y: 320, w: 256, h: 104, title: "Peak-hour roadside pollution declined" },
  { id: "efoot", kind: "evidence", x: -336, y: 320, w: 256, h: 104, title: "Foot-traffic gains tracked transit upgrades" },
  { id: "eretail", kind: "evidence", x: 116, y: 320, w: 256, h: 104, title: "Pickup-oriented merchants reported losses" },
  { id: "espill", kind: "evidence", x: 460, y: 320, w: 256, h: 104, title: "Boundary streets absorbed diverted traffic" }
];

const EDGES: Array<{ d: string; tone: "for" | "against" | "quiet"; width: number; dash?: string; head?: string }> = [
  { d: "M-570 128V50Q-570 40 -560 40H-10Q0 40 0 30V14", tone: "for", width: 1.5, head: "M0 5l-7 13h14z" },
  { d: "M-226 128V40", tone: "for", width: 1.5 },
  { d: "M570 128V50Q570 40 560 40H10", tone: "against", width: 1.5 },
  { d: "M226 128V40", tone: "against", width: 1.5 },
  { d: "M76 194H-58", tone: "against", width: 3, head: "M-71 194l13 -7v14z" },
  { d: "M-680 372H-692Q-702 372 -702 362V260", tone: "quiet", width: 1.5 },
  { d: "M-336 372H-348Q-358 372 -358 362V260", tone: "quiet", width: 1.5 },
  { d: "M116 372H104Q94 372 94 362V260", tone: "quiet", width: 1.5 },
  { d: "M460 372H448Q438 372 438 362V260", tone: "quiet", width: 1.5 },
  { d: "M268 -68H228", tone: "quiet", width: 1.5, dash: "2 6" }
];

const KIND_LABEL: Record<Kind, string> = {
  question: "QUESTION",
  open: "OPEN QUESTION",
  for: "CLAIM",
  against: "COUNTERCLAIM",
  evidence: "EVIDENCE"
};

function wrap(text: string, max: number) {
  const lines: string[] = [];
  let line = "";

  for (const word of text.split(" ")) {
    const next = `${line} ${word}`.trim();

    if (next.length > max && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }

  if (line) {
    lines.push(line);
  }

  return lines.slice(0, 3);
}

export function MapPreview({
  skeleton = false,
  label
}: {
  skeleton?: boolean;
  label?: string;
}) {
  return (
    <svg
      className={`map-preview${skeleton ? " map-preview--skeleton" : ""}`}
      viewBox="-770 -180 1540 640"
      role="img"
      aria-label={
        label ??
        "An example argument map: a question on top, two claims on the left, two counterclaims on the right, evidence under each, and one open question."
      }
    >
      <g className="map-preview__edges">
        {EDGES.map((edge) => (
          <g key={edge.d} className={`map-preview__edge map-preview__edge--${edge.tone}`}>
            <path d={edge.d} strokeWidth={edge.width} strokeDasharray={edge.dash} />
            {edge.head ? <path className="map-preview__head" d={edge.head} /> : null}
          </g>
        ))}
      </g>
      {CARDS.map((card, index) => {
        const marked = card.kind === "for" || card.kind === "against";
        const isQuestion = card.kind === "question";
        const isEvidence = card.kind === "evidence";

        return (
          <g
            key={card.id}
            className={`map-preview__card map-preview__card--${card.kind}`}
            style={{ animationDelay: `${index * 70}ms` }}
          >
            <rect className="map-preview__body" x={card.x} y={card.y} width={card.w} height={card.h} rx={14} />
            {skeleton ? (
              <>
                <rect className="map-preview__bone" x={card.x + 16} y={card.y + 20} width={72} height={8} rx={4} />
                <rect className="map-preview__bone" x={card.x + 16} y={card.y + 44} width={card.w - 64} height={12} rx={6} />
                <rect className="map-preview__bone" x={card.x + 16} y={card.y + 66} width={card.w - 120} height={12} rx={6} />
              </>
            ) : (
              <>
                {card.kind === "for" ? <circle className="map-preview__marker" cx={card.x + 20} cy={card.y + 24} r={4} /> : null}
                {card.kind === "against" ? (
                  <rect className="map-preview__marker" x={card.x + 16} y={card.y + 20} width={8} height={8} rx={2} />
                ) : null}
                <text className="map-preview__kind" x={card.x + (marked ? 31 : 16)} y={card.y + 28}>
                  {KIND_LABEL[card.kind]}
                </text>
                {wrap(card.title, isQuestion ? 34 : isEvidence ? 30 : 31).map((line, lineIndex) => (
                  <text
                    key={line}
                    className="map-preview__title"
                    x={card.x + 16}
                    y={card.y + (isQuestion ? 62 : 52) + lineIndex * (isQuestion ? 27 : 20)}
                  >
                    {line}
                  </text>
                ))}
                <text className="map-preview__meta" x={card.x + 16} y={card.y + card.h - 14}>
                  {isQuestion ? "2 for · 2 against · 1 open question" : "1 source"}
                </text>
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}
