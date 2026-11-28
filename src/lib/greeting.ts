export type GreetingKey =
  'home.greetingMorning' | 'home.greetingAfternoon' | 'home.greetingEvening' | 'home.greetingNight';

/** Picks a greeting for the given hour (0–23). */
export function greetingKeyForHour(hour: number): GreetingKey {
  if (hour >= 5 && hour < 12) return 'home.greetingMorning';
  if (hour >= 12 && hour < 17) return 'home.greetingAfternoon';
  if (hour >= 17 && hour < 22) return 'home.greetingEvening';
  return 'home.greetingNight';
}
