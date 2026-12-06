import { useEffect, useState, type ReactElement, type RefObject } from 'react';
import { createPortal } from 'react-dom';

/* BETA'S RAIL ICONS (Nov 27, from the approved preview). Each one acts out its page when you point at it (or tab to
   it): Today's sun rises over the horizon, Study's book turns a page, Hands-on types a command, Job prep's case lifts
   by its handle and its badge checks, Review's loop turns
   and ticks, Guide's compass needle swings and settles, the Kit's lid lifts, Look's slider knobs slide. The current page's
   icon has its key part in the accent. Each plays once per hover, under a second and a half; Calm plays none.
   The parts that move are classed (.sun, .page…); beta.css holds the motion. */

export type RailIconId = 'today' | 'study' | 'handson' | 'jobprep' | 'review' | 'guide' | 'kit' | 'look';

export function RailIcon({ id }: { id: RailIconId }) {
  return (
    <svg className="b-ic" data-ic={id} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {ART[id]}
    </svg>
  );
}

const ART: Record<RailIconId, ReactElement> = {
  today: <>
    {/* the sun is cut off at the horizon, so it rises from behind it */}
    <defs><clipPath id="b-ic-sky"><rect x="0" y="-6" width="24" height="21.6" /></clipPath></defs>
    <g className="sky" clipPath="url(#b-ic-sky)">
      <g className="sun">
        <circle className="hot core" cx="12" cy="15.2" r="3.6" />
        <path className="rays" d="M12 8.6V6.6M7.3 10.4 5.9 9M16.7 10.4 18.1 9M5.4 15.2H3.6M18.6 15.2h1.8" />
      </g>
    </g>
    <path className="ground" d="M2.5 16.2h19" />
    <path className="road" d="M12 16.2 8 21M12 16.2l4 4.8M12 16.2V21" />
  </>,
  study: <>
    <path className="lp" d="M12 6.6C9.6 5 6.6 4.8 3.5 5.6v12.2c3.1-.8 6.1-.6 8.5 1.1" />
    <path className="rp" d="M12 6.6c2.4-1.6 5.4-1.8 8.5-1v12.2c-3.1-.8-6.1-.6-8.5 1.1" />
    <path className="page hot" d="M12 6.6c2.4-1.6 5.4-1.8 8.5-1v12.2c-3.1-.8-6.1-.6-8.5 1.1" />
    <path className="spine" d="M12 6.6v12.3" />
  </>,
  handson: <>
    <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
    <path className="bar" d="M3 8h18" />
    <path className="hot prompt" d="M6.8 11.2l2.3 2-2.3 2" />
    <path className="typed" d="M11.2 15.2h6.2" />
    <path className="cur hot" d="M11.2 15.2h2" />
  </>,
  jobprep: <>
    {/* a case: on hover it lifts by its handle and the badge on its front checks (Dec 6) */}
    <g className="case">
      <path className="handle" d="M9 7.5V5.6h6v1.9" />
      <rect x="3.5" y="7.5" width="17" height="12" rx="2" />
      <path d="M3.5 12.2h17" opacity=".55" />
      <path className="badge hot" d="M10 13.6l1.5 1.5 2.8-2.9" />
    </g>
  </>,
  review: <>
    <g className="loop">
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
      <path className="hot" d="M19.6 3.8v3.4h-3.4" />
    </g>
    <path className="tick hot" d="M8.6 12.2l2.3 2.3 4.4-4.6" />
  </>,
  guide: <>
    <circle cx="12" cy="12" r="8.5" />
    <path className="marks" d="M12 3.5v1.6M20.5 12h-1.6M12 20.5v-1.6M3.5 12h1.6" />
    <g className="needle">
      <path className="hot" d="M12 6.4l2 5.6h-4z" />
      <path d="M12 17.6l-2-5.6h4z" />
    </g>
  </>,
  kit: <>
    <rect x="3.5" y="10" width="17" height="9.5" rx="1.5" />
    <g className="lid">
      <path className="hot" d="M3.5 10h17l-1-2.6h-15z" />
      <path d="M9.5 7.4V5.6h5v1.8" />
    </g>
    <path d="M3.5 13.5h17M11 12.4h2v2.2h-2z" />
    <path className="spark" d="M12 4.4V2.6M8.6 5 7.6 3.6M15.4 5l1-1.4" />
  </>,
  look: <>
    {/* Look and settings: three sliders; on hover the knobs slide */}
    <path d="M4 7h16M4 12h16M4 17h16" opacity=".55" />
    <circle className="k1 hot" cx="9" cy="7" r="2" />
    <circle className="k2" cx="15" cy="12" r="2" />
    <circle className="k3" cx="7" cy="17" r="2" />
  </>,
};

/* The Field Kit's button belongs to the shared FieldKit (Stable's too), so Beta puts its kit icon inside that button
   from here, once the rail is on the page (an effect: the rail's ref is attached after its children's layout
   effects), instead of changing the shared component. */
export function KitIcon({ rail }: { rail: RefObject<HTMLElement | null> }) {
  const [btn, setBtn] = useState<HTMLElement | null>(null);
  useEffect(() => { setBtn(rail.current?.querySelector<HTMLElement>('.sq-kitbtn') ?? null); }, [rail]);
  return btn ? createPortal(<RailIcon id="kit" />, btn) : null;
}
