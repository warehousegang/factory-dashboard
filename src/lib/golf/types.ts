export type Vec = { x: number; y: number };

/** A line segment. */
export type Wall = { a: Vec; b: Vec };

/** Angle in degrees (0 = right, 90 = down); power 0 to 1. */
export type Shot = { angle: number; power: number };

export type Hole = {
  number: number;
  name: string;
  par: number;
  width: number;
  height: number;
  tee: Vec;
  cup: Vec;
  walls: Wall[];
  solution: Shot[];
  builtBy: string;
  builtOn: string;
};

export type ShotResult = {
  path: Vec[];
  end: Vec;
  sunk: boolean;
  steps: number;
  /** Each wall or edge bounce: the step it happened on, where, and the speed just before. */
  hits?: { step: number; pos: Vec; speed: number }[];
};
