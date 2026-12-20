export const DURATION_DEFAULT_MIN = 40;
export const DURATION_MIN_MIN = 5;
export const DURATION_MAX_MIN = 120;
export const DURATION_STEP_MIN = 5;

export const clampDuration = (minutes: number) =>
  Math.min(DURATION_MAX_MIN, Math.max(DURATION_MIN_MIN, minutes));

export const increaseDuration = (minutes: number) => clampDuration(minutes + DURATION_STEP_MIN);
export const decreaseDuration = (minutes: number) => clampDuration(minutes - DURATION_STEP_MIN);

export const canIncrease = (minutes: number) => minutes < DURATION_MAX_MIN;
export const canDecrease = (minutes: number) => minutes > DURATION_MIN_MIN;
