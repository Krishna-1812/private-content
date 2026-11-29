import { AI_MODEL, costUsd } from './ai.ts';
import type { Sql } from './db.ts';
import { HttpError, optStr } from './http.ts';

/**
 * Usage analytics for the friends test. Friends agree to this on the consent
 * screen. Events describe *what* was used (a screen, a feature, a sync), never
 * vault contents. Each batch also carries the device it came from.
 */
export interface IncomingDevice {
  id?: string;
  platform?: string;
  os?: string;
  osVersion?: string;
  model?: string;
  appVersion?: string;
  browser?: string;
  screen?: string;
  locale?: string;
  timezone?: string;
}

export interface IncomingEvent {
  name?: string;
  at?: number;
  sessionId?: string;
  screen?: string;
  props?: Record<string, unknown>;
}

const NAME = /^[a-z][a-z0-9_.:-]{0,63}$/;
const MAX_EVENTS = 500;

export async function ingestEvents(sql: Sql, userId: string, device: IncomingDevice, events: IncomingEvent[]) {
  if (!Array.isArray(events) || events.length > MAX_EVENTS) throw new HttpError(400, 'Bad events');
  const deviceId = optStr(device?.id, 64) ?? 'unknown';
  await sql`
    INSERT INTO devices (user_id, device_id, platform, os, os_version, model, app_version, browser, screen, locale, timezone)
    VALUES (${userId}, ${deviceId}, ${optStr(device?.platform, 20)}, ${optStr(device?.os, 40)}, ${optStr(device?.osVersion, 40)},
            ${optStr(device?.model, 80)}, ${optStr(device?.appVersion, 20)}, ${optStr(device?.browser, 80)},
            ${optStr(device?.screen, 20)}, ${optStr(device?.locale, 20)}, ${optStr(device?.timezone, 60)})
    ON CONFLICT (user_id, device_id) DO UPDATE SET
      platform = EXCLUDED.platform, os = EXCLUDED.os, os_version = EXCLUDED.os_version, model = EXCLUDED.model,
      app_version = EXCLUDED.app_version, browser = EXCLUDED.browser, screen = EXCLUDED.screen,
      locale = EXCLUDED.locale, timezone = EXCLUDED.timezone, last_seen = now()`;
  const now = Date.now();
  const rows = events
    .filter((e) => typeof e?.name === 'string' && NAME.test(e.name))
    .map((e) => {
      const at = typeof e.at === 'number' && e.at > now - 30 * 864e5 && e.at < now + 864e5 ? e.at : now;
      let props: string | null = null;
      if (e.props && typeof e.props === 'object') {
        const json = JSON.stringify(e.props);
        props = json.length <= 2000 ? json : null;
      }
      return {
        user_id: userId,
        device_id: deviceId,
        session_id: optStr(e.sessionId, 64),
        name: e.name as string,
        screen: optStr(e.screen, 200),
        props: props ? (JSON.parse(props) as Record<string, unknown>) : null,
        at: new Date(at),
      };
    });
  if (rows.length)
    await sql`INSERT INTO events ${sql(rows.map((r) => ({ ...r, props: r.props ? sql.json(r.props as never) : null })))}`;
  await sql`UPDATE users SET last_seen_at = now() WHERE id = ${userId}`;
  return rows.length;
}

const SYSTEM_EVENTS = ['app_open', 'app_background', 'screen_view'];

/** Everything the admin dashboard shows, for the last `days` days. */
export async function analyticsOverview(sql: Sql, days: number) {
  const since = new Date(Date.now() - days * 864e5);
  const [totals] = await sql`
    SELECT
      (SELECT count(*) FROM users)::int AS users,
      (SELECT count(*) FROM users WHERE consent_at IS NOT NULL)::int AS consented,
      (SELECT count(*) FROM vaults)::int AS with_vault,
      (SELECT count(DISTINCT user_id) FROM events WHERE at > now() - interval '1 day')::int AS active1,
      (SELECT count(DISTINCT user_id) FROM events WHERE at > now() - interval '7 days')::int AS active7,
      (SELECT count(DISTINCT user_id) FROM events WHERE at > now() - interval '30 days')::int AS active30,
      (SELECT count(DISTINCT session_id) FROM events WHERE at > ${since})::int AS sessions,
      (SELECT count(*) FROM events WHERE at > ${since})::int AS events,
      (SELECT count(*) FROM events WHERE at > ${since} AND name = 'error')::int AS errors,
      (SELECT count(*) FROM items)::int AS items,
      (SELECT count(*) FROM media WHERE complete)::int AS files,
      (COALESCE((SELECT sum(length(blob)) FROM items), 0) + COALESCE((SELECT sum(size) FROM media), 0))::bigint AS bytes,
      (SELECT count(*) FROM devices)::int AS devices`;

  const [session] = await sql`
    SELECT COALESCE(avg(d), 0)::float AS avg_sec, COALESCE(percentile_cont(0.5) WITHIN GROUP (ORDER BY d), 0)::float AS median_sec
    FROM (SELECT extract(epoch FROM max(at) - min(at)) AS d FROM events
          WHERE at > ${since} AND session_id IS NOT NULL GROUP BY session_id HAVING count(*) > 1) s`;

  const daily = await sql`
    WITH d AS (SELECT generate_series(date_trunc('day', ${since}::timestamptz), date_trunc('day', now()), interval '1 day') AS day)
    SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
      (SELECT count(DISTINCT user_id) FROM events e WHERE date_trunc('day', e.at) = d.day)::int AS active,
      (SELECT count(DISTINCT session_id) FROM events e WHERE date_trunc('day', e.at) = d.day)::int AS sessions,
      (SELECT count(*) FROM events e WHERE date_trunc('day', e.at) = d.day)::int AS events,
      (SELECT count(*) FROM events e WHERE date_trunc('day', e.at) = d.day AND e.name = 'error')::int AS errors,
      (SELECT count(*) FROM users u WHERE date_trunc('day', u.created_at) = d.day)::int AS signups
    FROM d ORDER BY d.day`;

  const hours = await sql`
    SELECT extract(hour FROM at)::int AS hour, count(*)::int AS events
    FROM events WHERE at > ${since} GROUP BY 1 ORDER BY 1`;

  const screens = await sql`
    SELECT screen, count(*)::int AS views, count(DISTINCT user_id)::int AS users
    FROM events WHERE at > ${since} AND name = 'screen_view' AND screen IS NOT NULL
    GROUP BY screen ORDER BY views DESC LIMIT 15`;

  const features = await sql`
    SELECT name, count(*)::int AS count, count(DISTINCT user_id)::int AS users
    FROM events WHERE at > ${since} AND NOT (name = ANY(${SYSTEM_EVENTS})) AND name <> 'error'
    GROUP BY name ORDER BY count DESC LIMIT 20`;

  const platforms = await sql`
    SELECT COALESCE(platform, 'unknown') AS label, count(DISTINCT user_id)::int AS users, count(*)::int AS devices
    FROM devices GROUP BY 1 ORDER BY users DESC`;
  const versions = await sql`
    SELECT COALESCE(app_version, 'unknown') AS label, count(DISTINCT user_id)::int AS users
    FROM devices GROUP BY 1 ORDER BY users DESC LIMIT 8`;
  const systems = await sql`
    SELECT trim(COALESCE(os, platform, 'unknown') || ' ' || COALESCE(split_part(os_version, '.', 1), '')) AS label,
      count(DISTINCT user_id)::int AS users
    FROM devices GROUP BY 1 ORDER BY users DESC LIMIT 8`;
  const browsers = await sql`
    SELECT COALESCE(browser, 'App') AS label, count(DISTINCT user_id)::int AS users
    FROM devices GROUP BY 1 ORDER BY users DESC LIMIT 8`;

  const [sync] = await sql`
    SELECT
      count(*) FILTER (WHERE name = 'cloud_sync')::int AS runs,
      count(*) FILTER (WHERE name = 'cloud_sync_failed')::int AS failures,
      COALESCE(sum((props->>'bytes')::float) FILTER (WHERE name = 'cloud_sync'), 0)::bigint AS bytes,
      COALESCE(avg((props->>'ms')::float) FILTER (WHERE name = 'cloud_sync'), 0)::float AS avg_ms
    FROM events WHERE at > ${since} AND name IN ('cloud_sync', 'cloud_sync_failed')`;

  const errors = await sql`
    SELECT e.at, e.screen, e.props, u.email, u.name
    FROM events e JOIN users u ON u.id = e.user_id
    WHERE e.name IN ('error', 'cloud_sync_failed') ORDER BY e.at DESC LIMIT 30`;

  // AI spend: token counts only (nothing sent to AI is stored).
  const aiRows = await sql`
    SELECT a.user_id, u.email, u.name, a.feature, count(*)::int AS requests,
      COALESCE(sum(a.input_tokens), 0)::float AS input, COALESCE(sum(a.output_tokens), 0)::float AS output,
      COALESCE(sum(a.cache_read_tokens), 0)::float AS cache_read, COALESCE(sum(a.cache_write_tokens), 0)::float AS cache_write
    FROM ai_usage a JOIN users u ON u.id = a.user_id
    WHERE a.at > ${since} GROUP BY a.user_id, u.email, u.name, a.feature`;
  const [aiEnabled] = await sql`SELECT count(*)::int AS n FROM users WHERE ai_consent_version IS NOT NULL`;
  const aiCost = (r: { input: number; output: number; cache_read: number; cache_write: number }) =>
    costUsd({ input: r.input, output: r.output, cacheRead: r.cache_read, cacheWrite: r.cache_write });
  const sumBy = (key: (r: (typeof aiRows)[number]) => string) => {
    const m = new Map<string, { requests: number; costUsd: number; email?: string; name?: string | null }>();
    for (const r of aiRows) {
      const k = key(r);
      const cur = m.get(k) ?? { requests: 0, costUsd: 0, email: r.email, name: r.name };
      cur.requests += r.requests;
      cur.costUsd += aiCost(r as never);
      m.set(k, cur);
    }
    return m;
  };
  const aiFeatures = [...sumBy((r) => r.feature)].map(([feature, v]) => ({ feature, requests: v.requests, costUsd: v.costUsd }));
  const aiPeople = [...sumBy((r) => r.user_id)]
    .map(([id, v]) => ({ id, email: v.email, name: v.name, requests: v.requests, costUsd: v.costUsd }))
    .sort((a, b) => b.costUsd - a.costUsd);

  const people = await sql`
    SELECT u.id, u.email, u.name, u.picture, u.created_at, u.consent_at, u.last_seen_at, u.last_sync_at,
      (SELECT count(DISTINCT session_id) FROM events e WHERE e.user_id = u.id AND e.at > ${since})::int AS sessions,
      (SELECT count(*) FROM events e WHERE e.user_id = u.id AND e.at > ${since})::int AS events,
      (SELECT count(*) FROM items i WHERE i.user_id = u.id)::int AS items,
      (SELECT count(*) FROM media m WHERE m.user_id = u.id AND m.complete)::int AS files,
      (COALESCE((SELECT sum(length(blob)) FROM items i WHERE i.user_id = u.id), 0)
        + COALESCE((SELECT sum(size) FROM media m WHERE m.user_id = u.id), 0))::bigint AS bytes,
      (SELECT array_agg(DISTINCT platform) FROM devices d WHERE d.user_id = u.id) AS platforms,
      EXISTS (SELECT 1 FROM vaults v WHERE v.user_id = u.id) AS has_vault
    FROM users u ORDER BY u.last_seen_at DESC NULLS LAST, u.created_at DESC`;

  return {
    days,
    totals: {
      users: totals!.users,
      consented: totals!.consented,
      withVault: totals!.with_vault,
      active1: totals!.active1,
      active7: totals!.active7,
      active30: totals!.active30,
      sessions: totals!.sessions,
      events: totals!.events,
      errors: totals!.errors,
      items: totals!.items,
      files: totals!.files,
      bytes: Number(totals!.bytes),
      devices: totals!.devices,
      avgSessionSec: session!.avg_sec,
      medianSessionSec: session!.median_sec,
    },
    daily,
    hours,
    screens,
    features,
    platforms,
    versions,
    systems,
    browsers,
    ai: {
      model: AI_MODEL,
      enabled: aiEnabled!.n,
      requests: aiFeatures.reduce((n, f) => n + f.requests, 0),
      users: aiPeople.length,
      costUsd: aiFeatures.reduce((n, f) => n + f.costUsd, 0),
      features: aiFeatures,
      people: aiPeople,
    },
    sync: { runs: sync!.runs, failures: sync!.failures, bytes: Number(sync!.bytes), avgMs: sync!.avg_ms },
    errors: errors.map((e) => ({ at: e.at, screen: e.screen, props: e.props, email: e.email, name: e.name })),
    people: people.map((p) => ({
      id: p.id,
      email: p.email,
      name: p.name,
      picture: p.picture,
      createdAt: p.created_at,
      consentAt: p.consent_at,
      lastSeenAt: p.last_seen_at,
      lastSyncAt: p.last_sync_at,
      sessions: p.sessions,
      events: p.events,
      items: p.items,
      files: p.files,
      bytes: Number(p.bytes),
      platforms: (p.platforms as string[] | null)?.filter(Boolean) ?? [],
      hasVault: p.has_vault,
    })),
  };
}

/** One person: profile, devices, daily activity and their latest events. */
export async function personActivity(sql: Sql, userId: string, days: number) {
  const since = new Date(Date.now() - days * 864e5);
  const [user] = await sql`
    SELECT id, email, name, picture, created_at, consent_at, last_seen_at, last_sync_at FROM users WHERE id = ${userId}`;
  if (!user) throw new HttpError(404, 'Not found');
  const devices = await sql`
    SELECT device_id, platform, os, os_version, model, app_version, browser, screen, locale, timezone, first_seen, last_seen
    FROM devices WHERE user_id = ${userId} ORDER BY last_seen DESC`;
  const daily = await sql`
    WITH d AS (SELECT generate_series(date_trunc('day', ${since}::timestamptz), date_trunc('day', now()), interval '1 day') AS day)
    SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
      (SELECT count(*) FROM events e WHERE e.user_id = ${userId} AND date_trunc('day', e.at) = d.day)::int AS events,
      (SELECT count(DISTINCT session_id) FROM events e WHERE e.user_id = ${userId} AND date_trunc('day', e.at) = d.day)::int AS sessions
    FROM d ORDER BY d.day`;
  const features = await sql`
    SELECT name, count(*)::int AS count FROM events
    WHERE user_id = ${userId} AND at > ${since} AND NOT (name = ANY(${SYSTEM_EVENTS}))
    GROUP BY name ORDER BY count DESC LIMIT 12`;
  const screens = await sql`
    SELECT screen, count(*)::int AS views FROM events
    WHERE user_id = ${userId} AND at > ${since} AND name = 'screen_view' AND screen IS NOT NULL
    GROUP BY screen ORDER BY views DESC LIMIT 12`;
  const [session] = await sql`
    SELECT count(*)::int AS sessions, COALESCE(avg(d), 0)::float AS avg_sec
    FROM (SELECT extract(epoch FROM max(at) - min(at)) AS d FROM events
          WHERE user_id = ${userId} AND at > ${since} AND session_id IS NOT NULL GROUP BY session_id) s`;
  const events = await sql`
    SELECT name, screen, props, at, device_id FROM events WHERE user_id = ${userId} ORDER BY at DESC LIMIT 300`;
  return {
    profile: {
      id: user.id,
      email: user.email,
      name: user.name,
      picture: user.picture,
      createdAt: user.created_at,
      consentAt: user.consent_at,
      lastSeenAt: user.last_seen_at,
      lastSyncAt: user.last_sync_at,
    },
    sessions: session!.sessions,
    avgSessionSec: session!.avg_sec,
    devices,
    daily,
    features,
    screens,
    events,
  };
}
