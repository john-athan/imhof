// What the guide can say. Every line is recorded ahead of time (tools/voice.ts) with Kokoro-82M, voice af_heart, the
// voice peppermint speaks with: it knows English only, so the guide speaks English and leaves street names to the
// screen. Nothing is synthesised on the phone, so it speaks at once, without net and with the screen off.
export const TURNS: Record<string, string> = {
  left: "turn left", right: "turn right", "slight-left": "bear left", "slight-right": "bear right", "sharp-left": "make a sharp left", "sharp-right": "make a sharp right", uturn: "make a U-turn",
  "keep-left": "keep left", "keep-right": "keep right", straight: "keep going straight", "exit-left": "take the exit on the left", "exit-right": "take the exit on the right", "ramp-left": "take the ramp on the left", "ramp-right": "take the ramp on the right", ramp: "take the ramp",
  merge: "merge", ferry: "take the ferry", round: "enter the roundabout", "round-1": "at the roundabout, take the first exit", "round-2": "at the roundabout, take the second exit", "round-3": "at the roundabout, take the third exit", "round-4": "at the roundabout, take the fourth exit", "round-5": "at the roundabout, take the fifth exit", "round-6": "at the roundabout, take the sixth exit",
};
export const DISTANCES: [number, string][] = [[50, "fifty meters"], [100, "one hundred meters"], [150, "one hundred and fifty meters"], [200, "two hundred meters"], [300, "three hundred meters"], [400, "four hundred meters"], [500, "five hundred meters"], [600, "six hundred meters"], [800, "eight hundred meters"], [1000, "one kilometer"], [1500, "one and a half kilometers"]];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Clip name and its words. */
export function clips(): Record<string, string> {
  const out: Record<string, string> = { arrive: "You have arrived at your destination.", reroute: "You left the route. Here is a new one.", back: "Back on the route." };
  for (const [m, d] of DISTANCES) out[`in-${m}-end`] = `In ${d}, you will arrive at your destination.`;
  for (const [k, t] of Object.entries(TURNS)) {
    out[`now-${k}`] = `${cap(t)}.`; out[`then-${k}`] = `Then, ${t}.`;
    for (const [m, d] of DISTANCES) out[`in-${m}-${k}`] = `In ${d}, ${t}.`;
  }
  return out;
}
/** Which turn a Valhalla maneuver is; null for those that need no words (continue, name changes, leaving a roundabout). */
export function turnOf(type: number, exit?: number): string | null {
  switch (type) {
    case 9: return "slight-right"; case 10: return "right"; case 11: return "sharp-right"; case 12: case 13: return "uturn"; case 14: return "sharp-left"; case 15: return "left"; case 16: return "slight-left";
    case 17: return "ramp"; case 18: return "ramp-right"; case 19: return "ramp-left"; case 20: return "exit-right"; case 21: return "exit-left"; case 22: return "straight"; case 23: return "keep-right"; case 24: return "keep-left";
    case 25: case 37: case 38: return "merge"; case 26: return exit && exit <= 6 ? `round-${exit}` : "round"; case 28: return "ferry"; default: return null;
  }
}
/** The recorded distance nearest to the real one. */
export const bucket = (m: number): number => DISTANCES.reduce((a, [d]) => (Math.abs(Math.log(d / m)) < Math.abs(Math.log(a / m)) ? d : a), DISTANCES[0][0]);
