import { greetingKeyForHour } from '@/lib/greeting';

describe('greetingKeyForHour', () => {
  it.each([
    [5, 'home.greetingMorning'],
    [11, 'home.greetingMorning'],
    [12, 'home.greetingAfternoon'],
    [16, 'home.greetingAfternoon'],
    [17, 'home.greetingEvening'],
    [21, 'home.greetingEvening'],
    [22, 'home.greetingNight'],
    [0, 'home.greetingNight'],
    [4, 'home.greetingNight'],
  ])('hour %i → %s', (hour, key) => {
    expect(greetingKeyForHour(hour)).toBe(key);
  });
});
