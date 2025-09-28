export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export const lerp = (a, b, t) => a + (b - a) * t;

export const calculateDriftGain = (duration, angleDeg, multiplier = 1) => {
  if (duration <= 0 || angleDeg <= 0) return 0;
  const angle = Math.abs(angleDeg);
  return duration * angle * Math.max(1, multiplier);
};

export const easeOutExpo = (x) => (x === 1 ? 1 : 1 - Math.pow(2, -10 * x));
