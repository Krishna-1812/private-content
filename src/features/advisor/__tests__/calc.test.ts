import fs from 'fs';
import path from 'path';

import { advise, evaluate, type Spend } from '../calc';
import type { RulesFile } from '../types';

const file = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../../../../public/card-rules.json'), 'utf8'),
) as RulesFile;
const card = (id: string) => {
  const c = file.cards.find((x) => x.id === id);
  if (!c) throw new Error(`no rules for ${id}`);
  return c;
};
const inr = (s: Partial<Spend>): Spend => ({
  amount: 1000,
  cur: 'INR',
  category: 'general',
  channel: 'online',
  ...s,
});

describe('card advisor calculator', () => {
  it('books PVR on BookMyShow when that earns more (Millennia 5% vs 1%)', () => {
    const spend = inr({ amount: 1000, category: 'movies', merchant: 'pvr' });
    const [a] = advise(spend, [card('hdfc-millennia')], file);
    expect(a!.best!.route.merchant).toBe('bookmyshow');
    expect(a!.best!.total).toBe(50);
    const direct = evaluate(card('hdfc-millennia'), spend, { merchant: 'pvr', via: null });
    expect(direct.total).toBe(10);
  });

  it('applies SmartBuy 10X on hotels for Infinia, in 150-rupee blocks', () => {
    const spend = inr({ amount: 10000, category: 'hotels', merchant: null });
    const o = evaluate(card('hdfc-infinia'), spend, { merchant: null, via: 'smartbuy' });
    expect(o.units).toBe(3300); // 66 blocks × 50
    expect(o.rewards).toBe(1650); // at ₹0.50
    expect(o.rewardsBest).toBe(3300); // at ₹1
    const direct = evaluate(card('hdfc-infinia'), spend, { merchant: null, via: null });
    expect(direct.units).toBe(330);
  });

  it('caps the SmartBuy bonus at the monthly group limit', () => {
    const spend = inr({ amount: 100000, category: 'hotels' });
    const o = evaluate(card('hdfc-regalia-gold'), spend, { merchant: null, via: 'smartbuy' });
    // base 500 blocks × 5 = 2,500; 10X would add 22,500 but the bonus is capped at 4,000.
    expect(o.units).toBe(2500 + 4000);
  });

  it('caps Regalia Gold 5X brands at 5,000 bonus points', () => {
    const o = evaluate(
      card('hdfc-regalia-gold'),
      inr({ amount: 10000, merchant: 'myntra', category: 'fashion' }),
      {
        merchant: 'myntra',
        via: null,
      },
    );
    expect(o.units).toBe(1250);
    expect(o.rewards).toBe(437.5);
  });

  it('earns nothing on fuel but waives the surcharge', () => {
    const o = evaluate(card('hdfc-infinia'), inr({ amount: 2000, category: 'fuel', channel: 'offline' }), {
      merchant: null,
      via: null,
    });
    expect(o.units).toBe(0);
    expect(o.waiver).toBe(20);
    expect(o.excluded).toMatch(/No Reward Points/);
    expect(o.total).toBe(20); // the waiver is still a benefit
  });

  it('caps Swiggy BLCK 10% at ₹1,500 a statement', () => {
    const o = evaluate(
      card('hdfc-swiggy-blck'),
      inr({ amount: 20000, merchant: 'swiggy', category: 'food_delivery' }),
      {
        merchant: 'swiggy',
        via: null,
      },
    );
    expect(o.total).toBe(1500);
  });

  it('uses only the UPI rate for RuPay UPI payments', () => {
    const o = evaluate(
      card('hdfc-tata-neu-infinity'),
      inr({ amount: 1000, merchant: 'bigbasket', category: 'groceries', upi: true, channel: 'offline' }),
      { merchant: 'bigbasket', via: null },
    );
    expect(o.units).toBe(5);
  });

  it('ranks cards by usual value and keeps foreign cards out of rupee comparisons', () => {
    const spend = inr({ amount: 1000, category: 'movies', merchant: 'pvr' });
    const ranked = advise(spend, [card('hdfc-freedom'), card('hdfc-millennia'), card('hdfc-infinia')], file);
    expect(ranked[0]!.cardId).toBe('hdfc-millennia');
    for (let i = 1; i < ranked.length; i++)
      expect(ranked[i - 1]!.best!.total).toBeGreaterThanOrEqual(ranked[i]!.best!.total);
  });

  it('charges the forex markup on foreign spends', () => {
    const o = evaluate(card('hdfc-infinia'), inr({ amount: 10000, intl: true }), {
      merchant: null,
      via: null,
    });
    expect(o.markup).toBe(200);
    expect(o.total).toBe(o.rewards - 200);
  });

  it('takes the Kotak Cashback+ PVR buy-one-get-one, then 5% on what is charged', () => {
    const spend = inr({ amount: 1000, category: 'movies', merchant: 'pvr' });
    const o = evaluate(card('kotak-cashback-plus'), spend, { merchant: 'pvr', via: null });
    expect(o.total).toBe(250 + 37.5);
  });

  it('gives Kotak Air 3 miles per ₹100 on Unbox flights, and none on Air+ abroad', () => {
    const flight = inr({ amount: 10000, category: 'flights' });
    const air = evaluate(card('kotak-air'), flight, { merchant: null, via: 'kotak_unbox' });
    expect(air.units).toBe(300);
    expect(air.rewards).toBe(150);
    const abroad = evaluate(card('kotak-air-plus'), inr({ amount: 10000, intl: true, channel: 'offline' }), {
      merchant: null,
      via: null,
    });
    expect(abroad.units).toBe(0);
  });

  it('IDFC: hotels in the app earn 10X plus the 20% bonus; HPCL fuel earns 30X on Power+', () => {
    const hotel = evaluate(card('idfc-wealth'), inr({ amount: 10000, category: 'hotels' }), {
      merchant: null,
      via: 'idfc_app',
    });
    expect(hotel.units).toBe(500 + 2000);
    expect(hotel.rewards).toBe(625);
    const fuel = evaluate(
      card('idfc-power-plus'),
      inr({ amount: 3000, category: 'fuel', channel: 'offline' }),
      { merchant: 'hpcl', via: null },
    );
    expect(fuel.units).toBe(600);
    const other = evaluate(
      card('idfc-power-plus'),
      inr({ amount: 3000, category: 'fuel', channel: 'offline' }),
      { merchant: 'iocl', via: null },
    );
    expect(other.units).toBe(0);
  });

  it('IDFC Millennia takes 25% off PVR tickets on District', () => {
    const [a] = advise(
      inr({ amount: 1000, category: 'movies', merchant: 'pvr' }),
      [card('idfc-millennia')],
      file,
    );
    expect(a!.best!.route.merchant).toBe('district');
    expect(a!.best!.total).toBe(100 + 3);
  });

  it('SC EaseMyTrip: 10X only direct with the airline, and the 10% code wins on EaseMyTrip', () => {
    const spend = inr({ amount: 10000, category: 'flights', merchant: 'indigo' });
    const emt = card('sc-easemytrip');
    expect(evaluate(emt, spend, { merchant: 'indigo', via: null }).units).toBe(1000);
    expect(evaluate(emt, spend, { merchant: 'makemytrip', via: null }).units).toBe(200);
    const [a] = advise(spend, [emt], file);
    expect(a!.best!.route.merchant).toBe('easemytrip');
    expect(a!.best!.total).toBe(1000 + 45); // ₹1,000 off, then 180 points on ₹9,000 at ₹0.25
    const smart = evaluate(card('sc-smart'), inr({ amount: 80000 }), { merchant: null, via: null });
    expect(smart.total).toBe(1000); // 2% online, capped at ₹1,000 a statement
  });

  it('RBL: ShopRite grocery points stop at 1,000 a month; World Safari earns nothing abroad except travel', () => {
    const groc = evaluate(card('rbl-shoprite'), inr({ amount: 10000, category: 'groceries' }), { merchant: null, via: null });
    expect(groc.units).toBe(1000 + 50);
    const ws = card('rbl-world-safari');
    expect(evaluate(ws, inr({ amount: 10000, intl: true }), { merchant: null, via: null }).units).toBe(0);
    expect(evaluate(ws, inr({ amount: 10000, category: 'hotels', intl: true }), { merchant: null, via: null }).units).toBe(500);
  });

  it('BOBCARD Eterna: 5X online up to 5,000 points, nothing on excluded supermarkets even online', () => {
    const e = card('bob-eterna');
    const none = { merchant: null, via: null };
    expect(evaluate(e, inr({ amount: 10000 }), none).units).toBe(1500);
    expect(evaluate(e, inr({ amount: 50000 }), none).units).toBe(5000 + 500);
    expect(evaluate(e, inr({ amount: 10000, category: 'groceries' }), none).units).toBe(0);
    expect(evaluate(e, inr({ amount: 10000, category: 'utilities' }), none).units).toBe(300);
    const scapia = evaluate(card('bob-scapia'), inr({ amount: 10000, category: 'flights' }), {
      merchant: null,
      via: 'scapia_app',
    });
    expect(scapia.rewards).toBe(400); // 2,000 coins at 5 = ₹1
  });

  it('Amex India: points in whole ₹50 blocks; Platinum earns 5 per ₹100 on fuel; markup counts abroad', () => {
    const none = { merchant: null, via: null };
    expect(evaluate(card('amexin-mrcc'), inr({ amount: 1049 }), none).units).toBe(20);
    expect(evaluate(card('amexin-platinum'), inr({ amount: 4000, category: 'fuel' }), none).units).toBe(200);
    const abroad = evaluate(card('amexin-platinum'), inr({ amount: 4000, intl: true }), none);
    expect(abroad.units).toBe(300);
    expect(abroad.total).toBe(120 - 140);
  });

  it('IndusInd Pinnacle: 2.5 online, but online travel is 1.5 and rent stops at 500 points', () => {
    const p = card('indusind-pinnacle');
    const none = { merchant: null, via: null };
    expect(evaluate(p, inr({ amount: 10000 }), none).units).toBe(250);
    expect(evaluate(p, inr({ amount: 10000, category: 'flights' }), none).units).toBe(150);
    expect(evaluate(p, inr({ amount: 100000, category: 'rent' }), none).units).toBe(500);
  });

  it('Chase Freedom Flex: the quarterly 5% stops at $1,500 and ends with its quarter', () => {
    const flex = card('chase-freedom-flex');
    const none = { merchant: null, via: null };
    const usd = (amount: number) => inr({ amount, cur: 'USD', category: 'groceries', channel: 'offline' });
    jest.useFakeTimers().setSystemTime(new Date('2026-12-15T12:00:00Z'));
    try {
      expect(evaluate(flex, usd(1000), none).total).toBe(50);
      expect(evaluate(flex, usd(2000), none).total).toBe(80); // 5% on $1,500, then 1%
      jest.setSystemTime(new Date('2027-01-02T12:00:00Z'));
      expect(evaluate(flex, usd(1000), none).total).toBe(10);
    } finally {
      jest.useRealTimers();
    }
    const reserve = card('chase-sapphire-reserve');
    const flights = inr({ amount: 1000, cur: 'USD', category: 'flights' });
    expect(evaluate(reserve, flights, { merchant: null, via: 'chase_travel' }).units).toBe(8000);
    expect(evaluate(reserve, flights, { merchant: null, via: null }).units).toBe(4000);
    expect(evaluate(reserve, flights, { merchant: 'expedia', via: null }).units).toBe(1000);
  });

  it('Amex US: supermarket bonuses skip warehouse clubs and stop at their yearly cap; streaming is by service', () => {
    const none = { merchant: null, via: null };
    const usd = (o: Partial<Spend>) => inr({ cur: 'USD', channel: 'offline', ...o });
    const bcp = card('amex-blue-cash-preferred');
    expect(evaluate(bcp, usd({ amount: 10000, category: 'groceries' }), none).total).toBe(400);
    expect(evaluate(bcp, usd({ category: 'groceries' }), { merchant: 'costco', via: null }).total).toBe(10);
    expect(evaluate(bcp, usd({ amount: 20, category: 'entertainment' }), { merchant: 'netflix', via: null }).total).toBe(1.2);
    expect(evaluate(bcp, usd({ amount: 20, category: 'entertainment' }), none).total).toBe(0.2);
    const gold = evaluate(card('amex-gold'), usd({ category: 'dining' }), none);
    expect(gold.units).toBe(4000);
    expect(gold.rewards).toBe(24);
    expect(gold.rewardsBest).toBe(40);
    const plat = card('amex-platinum');
    expect(evaluate(plat, usd({ category: 'hotels' }), none).units).toBe(1000);
    expect(evaluate(plat, usd({ category: 'hotels' }), { merchant: null, via: 'amex_travel' }).units).toBe(5000);
  });

  it('Discover it: the 5% moves from restaurants to groceries on 1 January', () => {
    const d = card('discover-it');
    const none = { merchant: null, via: null };
    const usd = (category: string) => inr({ amount: 100, cur: 'USD', category, channel: 'offline' });
    jest.useFakeTimers().setSystemTime(new Date('2026-12-20T12:00:00Z'));
    try {
      expect(evaluate(d, usd('dining'), none).total).toBe(5);
      expect(evaluate(d, usd('groceries'), none).total).toBe(1);
      jest.setSystemTime(new Date('2027-01-05T12:00:00Z'));
      expect(evaluate(d, usd('dining'), none).total).toBe(1);
      expect(evaluate(d, usd('groceries'), none).total).toBe(5);
      expect(evaluate(d, usd('groceries'), { merchant: 'walmart', via: null }).total).toBe(1);
    } finally {
      jest.useRealTimers();
    }
  });
});
