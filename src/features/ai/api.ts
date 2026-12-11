import { track } from '@/features/analytics/track';
import { CloudError, cloudJson } from '@/features/cloud/api';

import type { ParsedSpend } from '@/features/advisor/spend';

import { aiToken, markAiSignedOut } from './account';

/** Content blocks as the Messages API returns them; kept and sent back unchanged. */
export type AiBlock =
  | { type: 'text'; text: string; [k: string]: unknown }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown>; [k: string]: unknown }
  | { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean }
  | { type: string; [k: string]: unknown };

export interface AiMessage {
  role: 'user' | 'assistant';
  content: string | AiBlock[];
}

export interface AiReply {
  content: AiBlock[];
  stopReason: string | null;
}

export interface ScanTemplateSpec {
  id: string;
  name: string;
  fields: { key: string; label: string; kind: string; options?: string[] }[];
}

export interface ScanReply {
  readable: boolean;
  template: string;
  title: string;
  owner: string;
  fields: { key: string; value: string }[];
  notes: string;
}

async function call<T>(path: string, json: unknown): Promise<T> {
  try {
    return await cloudJson<T>('POST', path, { token: aiToken(), json });
  } catch (e) {
    if (e instanceof CloudError && e.status === 401) markAiSignedOut();
    throw e;
  }
}

export async function aiScan(input: {
  images: { data: string; mediaType: string }[];
  templates: ScanTemplateSpec[];
  locale?: string;
}): Promise<ScanReply> {
  const reply = await call<ScanReply>('ai/scan', input);
  track('ai_scan', { template: reply.template, readable: reply.readable });
  return reply;
}

export const aiAsk = (messages: AiMessage[]) => call<AiReply>('ai/ask', { messages });

/** The card advisor's reading of a spend question (see features/advisor/spend). */
export async function aiSpendParse(input: { question: string; currency: string; locale?: string }) {
  const reply = await call<ParsedSpend>('ai/spend', input);
  track('ai_advise', { understood: reply.understood });
  return reply;
}
