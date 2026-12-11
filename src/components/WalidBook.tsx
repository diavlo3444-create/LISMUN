import React, { useState, useEffect, useCallback } from 'react';

type BookPage =
  | { type: 'cover' }
  | { type: 'end' }
  | {
      type?: 'story';
      kicker: string;
      title: string;
      body: string[];
    };

/* ---------- EDIT THE STORY HERE ---------- */
const PAGES: BookPage[] = [
  { type: 'cover' },
  {
    kicker: 'Foreword',
    title: 'A Queen Moves Any Way She Wants',
    body: [
      'They say the queen is the most powerful piece on the board. Nobody told Mohammed Walid that was supposed to be a metaphor.',
      'This is the true and totally unexaggerated story of how a quiet kid from Riyadh became Deputy Secretary-General, and never once let anyone forget it.',
    ],
  },
  {
    kicker: 'Chapter I',
    title: 'Humble Beginnings',
    body: [
      "Every legend starts small. Walid's first office was a desk by the window, and his first title was “the new guy.”",
      "He had one pen, one notebook, and a plan so big it didn't fit on either.",
    ],
  },
  {
    kicker: 'Chapter I',
    title: 'The Grind',
    body: [
      'While everyone else slept, Walid drafted resolutions. While everyone else drafted resolutions, Walid was already drafting the amendments.',
      'People started whispering: “Who is this guy, and why is he always three moves ahead?”',
    ],
  },
  {
    kicker: 'Chapter II',
    title: 'Getting Strong',
    body: [
      "Strength isn't only in the gym, though yes, Walid went there too. Early. Daily. Unbothered.",
      'He built discipline the way he built everything else: slowly, relentlessly, and with a spreadsheet.',
    ],
  },
  {
    kicker: 'Chapter II',
    title: 'Leveling Up',
    body: [
      'One by one, the obstacles fell. Deadlines? Met. Debates? Won. Doubters? Quietly converted.',
      'By the end of the year, the notebook had been upgraded to a leather one. Naturally.',
    ],
  },
  {
    kicker: 'Chapter III',
    title: 'Stacking Up',
    body: [
      'Success has a way of compounding. A good idea became a good event. A good event became a legendary session.',
      "Suddenly the whole Secretariat was running on Walid's schedule, and everyone agreed it was the best schedule they'd ever seen.",
    ],
  },
  {
    kicker: 'Chapter III',
    title: 'Money Moves',
    body: [
      'Fortune followed. Not because he chased it, but because he kept showing up where it was going to be.',
      'Fresh fits. Clean setups. A watch that somehow always knew the time of his next big win.',
    ],
  },
  {
    kicker: 'Chapter IV',
    title: 'The Flex',
    body: [
      'Did he flex? Politely. Constantly. With the confidence of a man whose résumé needed its own bookshelf.',
      '“It\'s not bragging,” he\'d say, “if it\'s just the schedule of my week.”',
    ],
  },
  {
    kicker: 'Chapter IV',
    title: 'Content of Character',
    body: [
      'Rivals tried to match him. They brought preparation. He brought preparation, charisma, and a seat already reserved at the head of the table.',
      'Even the chess pieces started rearranging themselves to make room.',
    ],
  },
  {
    kicker: 'Chapter V',
    title: 'Deputy Secretary-General',
    body: [
      'And so he rose to the highest Secretariat office below the very top, Shared Queen Court, square D8, Black, Navy.',
      'From there, he surveys the whole board: every piece, every move, every opportunity.',
    ],
  },
  { type: 'end' },
];

const PREFIX_STYLE = `
.wb-overlay{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;
  background:radial-gradient(ellipse at center,rgba(10,18,40,.92),rgba(2,5,14,.97));backdrop-filter:blur(6px);
  animation:wb-fade .25s ease;padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));}
@keyframes wb-fade{from{opacity:0}to{opacity:1}}
.wb-stage{perspective:2200px;width:min(94vw,980px);height:min(63vw,660px);max-height:76vh;position:relative;}
.wb-book{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .68s cubic-bezier(.16,1,.3,1);
  filter:drop-shadow(0 30px 40px rgba(0,0,0,.6));}
.wb-sheet{position:absolute;top:0;left:50%;width:50%;height:100%;transform-origin:left center;transform-style:preserve-3d;
  transition:transform .78s cubic-bezier(.22,1,.36,1);}
.wb-face{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:hidden;cursor:pointer;}
.wb-front{border-radius:0 6px 6px 0;background:linear-gradient(90deg,#d9cba8 0%,#f4ecd8 8%,#f7f0de 100%);}
.wb-back{transform:rotateY(180deg);border-radius:6px 0 0 6px;background:linear-gradient(270deg,#d9cba8 0%,#f4ecd8 8%,#f7f0de 100%);}
.wb-page{height:100%;padding:clamp(18px,4.2vw,52px) clamp(16px,4vw,48px);display:flex;flex-direction:column;color:#2b2418;font-family:'Cormorant Garamond',Georgia,serif;}
.wb-kicker{font-family:'IBM Plex Mono',monospace;font-size:clamp(8px,1.1vw,11px);letter-spacing:.22em;text-transform:uppercase;color:#9a7b2f;margin-bottom:clamp(6px,1.4vw,14px);}
.wb-title{font-size:clamp(20px,3.4vw,38px);line-height:1.08;font-weight:600;margin:0 0 clamp(10px,2vw,22px);color:#1a2447;}
.wb-rule{width:48px;height:1px;background:#b8923a;margin-bottom:clamp(10px,2vw,22px);}
.wb-p{font-size:clamp(12.5px,1.75vw,19px);line-height:1.5;margin:0 0 clamp(8px,1.4vw,16px);}
.wb-p:first-of-type::first-letter{font-size:2.3em;float:left;line-height:.85;padding:3px 6px 0 0;color:#9a7b2f;font-weight:600;}
.wb-num{margin-top:auto;text-align:center;font-family:'IBM Plex Mono',monospace;font-size:10px;color:#9a8a68;letter-spacing:.2em;font-variant-numeric:tabular-nums;}
.wb-cover{height:100%;border-radius:0 6px 6px 0;background:linear-gradient(135deg,#16224b,#0b1330);border:2px solid #b8923a;box-shadow:inset 0 0 0 6px #0b1330,inset 0 0 0 7px rgba(184,146,58,.7);
  display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#e8c872;padding:24px;font-family:'Cormorant Garamond',Georgia,serif;}
.wb-cover .crest{font-size:clamp(34px,6vw,64px);margin-bottom:8px}
.wb-cover h2{font-size:clamp(24px,4.4vw,46px);line-height:1.05;margin:6px 0 12px;font-weight:600;letter-spacing:.03em;text-transform:uppercase}
.wb-cover .sub{font-style:italic;font-size:clamp(12px,1.8vw,19px);color:#cdb98a}
.wb-cover .hint{margin-top:clamp(14px,3vw,36px);font-family:'IBM Plex Mono',monospace;font-size:clamp(8px,1vw,10px);letter-spacing:.25em;color:#8f7a45}
.wb-end{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;font-family:'Cormorant Garamond',Georgia,serif;color:#1a2447;padding:24px;background:inherit}
.wb-end h3{font-size:clamp(26px,4.4vw,48px);margin:0 0 10px;font-weight:600}
.wb-end p{font-style:italic;font-size:clamp(13px,1.8vw,19px);color:#5c4f33;margin:0}
.wb-spine{position:absolute;left:50%;top:0;bottom:0;width:3px;transform:translateX(-50%);background:linear-gradient(#0000,#0006,#0000);pointer-events:none;z-index:999}
.wb-controls{margin-top:20px;display:flex;align-items:center;gap:14px;font-family:'IBM Plex Mono',monospace;font-size:11px;letter-spacing:.15em;color:#cdb98a;text-transform:uppercase}
.wb-btn{min-height:44px;min-width:44px;display:inline-flex;align-items:center;justify-content:center;background:rgba(255,255,255,.04);border:1px solid rgba(184,146,58,.55);color:#e8c872;padding:9px 16px;cursor:pointer;font:inherit;letter-spacing:.15em;transition:background .18s,transform .12s}
.wb-btn:hover:not(:disabled){background:rgba(184,146,58,.2)}
.wb-btn:active:not(:disabled){transform:scale(.975)}
.wb-btn:disabled{opacity:.35;cursor:default}
.wb-close{position:absolute;top:max(18px,env(safe-area-inset-top));right:max(22px,env(safe-area-inset-right))}
@media (prefers-reduced-motion:reduce){.wb-overlay,.wb-book,.wb-sheet{animation:none!important;transition:none!important}}
`;

const Page: React.FC<{ p: BookPage; n: number }> = ({ p, n }) =>
  p.type === 'cover' ? (
    <div className="wb-cover">
      <div className="crest">♛</div>
      <h2>
        Mohammed
        <br />
        Walid
      </h2>
      <div className="sub">The Queen Who Ran the Board</div>
      <div className="hint">CLICK TO OPEN</div>
    </div>
  ) : p.type === 'end' ? (
    <div className="wb-end">
      <h3>The End</h3>
      <p>...or just the beginning of the next chapter.</p>
    </div>
  ) : (
    <div className="wb-page">
      <div className="wb-kicker">{p.kicker}</div>
      <h3 className="wb-title">{p.title}</h3>
      <div className="wb-rule" />
      {p.body.map((t, i) => (
        <p className="wb-p" key={i}>
          {t}
        </p>
      ))}
      <div className="wb-num">— {n} —</div>
    </div>
  );

export interface WalidBookProps {
  open: boolean;
  onClose: () => void;
}

export default function WalidBook({ open, onClose }: WalidBookProps) {
  const sheets = Math.ceil(PAGES.length / 2);
  const [flipped, setFlipped] = useState(0);

  const next = useCallback(() => setFlipped((f) => Math.min(f + 1, sheets)), [sheets]);
  const prev = useCallback(() => setFlipped((f) => Math.max(f - 1, 0)), []);

  useEffect(() => {
    if (!open) return;
    setFlipped(0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prev();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, next, prev, onClose]);

  if (!open) return null;

  const shift = flipped === 0 ? '-25%' : flipped === sheets ? '25%' : '0%';

  return (
    <div className="wb-overlay" role="dialog" aria-modal="true" aria-label="Mohammed Walid's story">
      <style>{PREFIX_STYLE}</style>
      <button type="button" className="wb-btn wb-close" onClick={onClose}>
        Close ✕
      </button>

      <div className="wb-stage">
        <div className="wb-book" style={{ transform: `translateX(${shift})` }}>
          {flipped > 0 && flipped < sheets && <div className="wb-spine" />}
          {Array.from({ length: sheets }).map((_, i) => {
            const isFlipped = flipped > i;
            const z = isFlipped ? i : sheets - i;
            const front = PAGES[i * 2];
            const back = PAGES[i * 2 + 1];
            return (
              <div
                key={i}
                className="wb-sheet"
                style={{ zIndex: z, transform: `rotateY(${isFlipped ? -180 : 0}deg)` }}
              >
                <div className="wb-face wb-front" onClick={next}>
                  {front && <Page p={front} n={i * 2 + 1} />}
                </div>
                <div className="wb-face wb-back" onClick={prev}>
                  {back && <Page p={back} n={i * 2 + 2} />}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="wb-controls">
        <button type="button" className="wb-btn" onClick={prev} disabled={flipped === 0}>
          ← Prev
        </button>
        <span>
          {flipped === 0
            ? 'Cover'
            : flipped === sheets
              ? 'The End'
              : `Spread ${flipped} / ${sheets - 1}`}
        </span>
        <button type="button" className="wb-btn" onClick={next} disabled={flipped === sheets}>
          Next →
        </button>
      </div>
    </div>
  );
}
