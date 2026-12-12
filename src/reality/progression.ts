/** XP / levels / titles. Rewards participation and discovery; no mandatory grinding. */
export const TITLES: { level: number; title: string }[] = [
  { level: 1, title: "Dreamer" },
  { level: 3, title: "Creator" },
  { level: 5, title: "Inventor" },
  { level: 7, title: "Reality Hacker" },
  { level: 9, title: "Master of Chaos" },
  { level: 12, title: "World Architect" },
  { level: 15, title: "Reality Master" },
  { level: 20, title: "The Imagination" },
];

export function levelFor(xp: number): number {
  return 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 60));
}
export function xpForLevel(level: number): number {
  return 60 * (level - 1) ** 2;
}
export function titleFor(level: number): string {
  let t = TITLES[0].title;
  for (const x of TITLES) if (level >= x.level) t = x.title;
  return t;
}

export function rewardFor(opCount: number, newDiscoveries: number, newSecrets: number): { xp: number; coins: number } {
  return {
    xp: 8 + 4 * Math.min(opCount, 6) + newDiscoveries * 20 + newSecrets * 100,
    coins: 2 + newDiscoveries * 5 + newSecrets * 50,
  };
}
