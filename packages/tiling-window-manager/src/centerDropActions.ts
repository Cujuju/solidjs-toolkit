import { createMemo, type JSX } from 'solid-js';

/** The tiles a centre drop involves: the dragged one and the one under it. */
export interface CenterDropTarget { movedId: string; targetId: string }

/** One choice offered by a centre drop. */
export interface CenterDropAction {
  label: string;
  icon?: () => JSX.Element;
  /** Why this drop can't run the action; `undefined` (or unset) enables it. */
  disabledReason?: (drop: CenterDropTarget) => string | undefined;
  run: (drop: CenterDropTarget) => void;
}

/** The workspace's own centre actions, planned like any drop; a host may relabel or reorder them. */
export interface CenterDropDefaults { swap: CenterDropAction; tab: CenterDropAction }

const SWAP_BLOCKED = 'The tiles do not fit swapped';
const TABS_OFF = 'Tab groups are off';
const TAB_BLOCKED = 'The tabs do not fit here';

/** Resolves the centre-drop actions: the host's list, else Swap (and Tab when tabs are on). */
export function createCenterDropActions(deps: {
  tabs: () => boolean;
  custom: () => ((defaults: CenterDropDefaults) => readonly CenterDropAction[]) | undefined;
  canSwap: (drop: CenterDropTarget) => boolean;
  swap: (drop: CenterDropTarget) => void;
  canTab: (drop: CenterDropTarget) => boolean;
  tab: (drop: CenterDropTarget) => void;
}) {
  const defaults: CenterDropDefaults = {
    swap: { label: 'Swap', disabledReason: (drop) => (deps.canSwap(drop) ? undefined : SWAP_BLOCKED), run: deps.swap },
    tab: {
      label: 'Tab',
      disabledReason: (drop) => (!deps.tabs() ? TABS_OFF : deps.canTab(drop) ? undefined : TAB_BLOCKED),
      run: deps.tab,
    },
  };
  const actions = createMemo(() => deps.custom()?.(defaults) ?? (deps.tabs() ? [defaults.swap, defaults.tab] : [defaults.swap]));
  const enabled = (action: CenterDropAction, drop: CenterDropTarget) => action.disabledReason?.(drop) === undefined;
  return {
    actions,
    /** The centre zone drops only when some action can run. */
    canDrop: (drop: CenterDropTarget) => actions().some((action) => enabled(action, drop)),
    /** The dock guide's centre caption. */
    label: () => actions().map((action) => action.label).join(' / '),
    /** A lone action runs at once; several open the menu through `ask`. */
    choose: (drop: CenterDropTarget, ask: () => void) => {
      const list = actions();
      const only = list.length === 1 ? list[0] : undefined;
      if (!only) ask();
      else if (enabled(only, drop)) only.run({ movedId: drop.movedId, targetId: drop.targetId });
    },
  };
}
