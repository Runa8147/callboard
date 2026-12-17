export type Scene = {
  id: string;
  number: string;
  description: string;
  /** 24-hour "HH:MM", or "" when not set yet. */
  time: string;
};

export type CastMember = {
  id: string;
  name: string;
  character: string;
  /** 24-hour "HH:MM", or "" when not set yet. */
  time: string;
};

export type Shoot = {
  version: 1;
  title: string;
  /** ISO "YYYY-MM-DD", or "" when not set yet. */
  date: string;
  location: string;
  /** 24-hour "HH:MM", or "" when not set yet. */
  callTime: string;
  scenes: Scene[];
  cast: CastMember[];
  /** ISO timestamp of the last edit. */
  updatedAt: string;
};

export type TimelineItem =
  | { id: string; kind: 'scene'; time: string; scene: Scene }
  | { id: string; kind: 'cast'; time: string; member: CastMember };

export type ParsedScene = {
  number: string;
  description: string;
  time: string;
};

export type ParsedCast = {
  name: string;
  character: string;
  time: string;
};

/** A loose, partial sheet returned by the AI helper or the on-device parser. */
export type ParsedShoot = {
  title: string;
  date: string;
  location: string;
  callTime: string;
  scenes: ParsedScene[];
  cast: ParsedCast[];
};
