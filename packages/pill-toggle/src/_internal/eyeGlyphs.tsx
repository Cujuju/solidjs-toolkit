import type { JSX } from 'solid-js';

const STROKE_WIDTH = 2;

function Svg(props: { size: number; children: JSX.Element }): JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={props.size}
      height={props.size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width={STROKE_WIDTH}
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {props.children}
    </svg>
  );
}

/** The eye appearance's body: Lucide `eye` and `eye-off`, stacked so the swap cross-fades. */
export function EyeGlyphs(props: { size: number; enabled: boolean }): JSX.Element {
  return (
    <>
      <span class="ctp-eye ctp-eye-on" data-active={props.enabled ? 'true' : 'false'}>
        <Svg size={props.size}>
          <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
          <circle cx="12" cy="12" r="3" />
        </Svg>
      </span>
      <span class="ctp-eye ctp-eye-off" data-active={props.enabled ? 'false' : 'true'}>
        <Svg size={props.size}>
          <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
          <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
          <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
          <path d="m2 2 20 20" />
        </Svg>
      </span>
    </>
  );
}
