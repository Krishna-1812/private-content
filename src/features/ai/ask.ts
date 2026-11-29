import { create } from 'zustand';

import { track } from '@/features/analytics/track';
import { CloudError } from '@/features/cloud/api';
import { useSession } from '@/features/security/session';

import { aiAsk, type AiBlock, type AiMessage } from './api';
import { runVaultTool, type ToolActivity, type ToolContext } from './vaultTools';

/**
 * One Ask My Wallet conversation, in memory only: it's dropped when the
 * vault locks. `messages` is exactly what goes to the AI (assistant turns are
 * sent back unchanged, as the API requires); `turns` is what the screen shows.
 */
export interface AskTurn {
  id: string;
  question: string;
  /** The answer text, with [[item:…]] and [[secret:…]] markers. */
  answer: string | null;
  /** What the phone looked up while answering. */
  activity: ToolActivity[];
  state: 'thinking' | 'done' | 'error';
  error?: string;
}

interface AskState {
  messages: AiMessage[];
  turns: AskTurn[];
  busy: boolean;
  ask(question: string, ctx: () => ToolContext): Promise<void>;
  reset(): void;
}

const MAX_ROUNDS = 8;
let turnSeq = 0;

const textOf = (blocks: AiBlock[]) =>
  blocks
    .filter((b): b is { type: 'text'; text: string } => b.type === 'text' && typeof b.text === 'string')
    .map((b) => b.text)
    .join('\n\n')
    .trim();

const today = () => {
  const d = new Date();
  return `${d.toISOString().slice(0, 10)} (${d.toLocaleDateString('en', { weekday: 'long' })})`;
};

const friendlyError = (e: unknown) =>
  e instanceof CloudError
    ? e.status === 0
      ? 'You’re offline. Ask again once you’re connected.'
      : e.message
    : 'Something went wrong. Try again.';

export const useAsk = create<AskState>((set, get) => ({
  messages: [],
  turns: [],
  busy: false,

  async ask(question, ctx) {
    const q = question.trim();
    if (!q || get().busy) return;
    const epoch = useSession.getState().lockEpoch;
    const id = `t${++turnSeq}`;
    const update = (patch: Partial<AskTurn>) =>
      set((s) => ({ turns: s.turns.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
    const stillOpen = () => useSession.getState().lockEpoch === epoch;

    const before = get().messages;
    let messages: AiMessage[] = [
      ...before,
      {
        role: 'user',
        content: [
          { type: 'text', text: `Today is ${today()}.` },
          { type: 'text', text: q },
        ],
      },
    ];
    set((s) => ({
      busy: true,
      turns: [...s.turns, { id, question: q, answer: null, activity: [], state: 'thinking' }],
    }));
    track('ai_ask');

    try {
      for (let round = 0; round < MAX_ROUNDS; round++) {
        const reply = await aiAsk(messages);
        if (!stillOpen()) return;
        messages = [...messages, { role: 'assistant', content: reply.content }];

        if (reply.stopReason === 'tool_use') {
          const calls = reply.content.filter(
            (b): b is Extract<AiBlock, { type: 'tool_use' }> => b.type === 'tool_use',
          );
          const context = ctx();
          const results: AiBlock[] = [];
          const activity: ToolActivity[] = [];
          for (const call of calls) {
            const run = runVaultTool(call.name, call.input ?? {}, context);
            activity.push(run.activity);
            results.push({ type: 'tool_result', tool_use_id: call.id, content: run.content, ...(run.isError ? { is_error: true } : {}) });
          }
          update({ activity: [...(get().turns.find((t) => t.id === id)?.activity ?? []), ...activity] });
          messages = [...messages, { role: 'user', content: results }];
          continue;
        }

        const text = textOf(reply.content);
        if (reply.stopReason === 'refusal')
          update({ state: 'done', answer: text || 'I can’t help with that one. Try asking another way.' });
        else update({ state: 'done', answer: text || 'I couldn’t find an answer to that.' });
        // Keep the conversation only once it ends on a full answer.
        set({ messages });
        return;
      }
      update({ state: 'error', error: 'That took too many steps. Try a simpler question.' });
    } catch (e) {
      if (stillOpen()) update({ state: 'error', error: friendlyError(e) });
    } finally {
      if (stillOpen()) set({ busy: false });
    }
  },

  reset() {
    set({ messages: [], turns: [], busy: false });
  },
}));

let wired = false;

/** Forgets the conversation whenever the vault locks or another vault opens. */
export function wireAskToSession() {
  if (wired) return;
  wired = true;
  useSession.subscribe((state, prev) => {
    if (state.lockEpoch !== prev.lockEpoch || state.session?.vaultId !== prev.session?.vaultId)
      useAsk.getState().reset();
  });
}

/** Splits an answer into text and the item / secret buttons the AI asked for. */
export type AnswerPart =
  | { kind: 'text'; text: string }
  | { kind: 'item'; id: string }
  | { kind: 'secret'; id: string; field: string };

export function parseAnswer(answer: string): AnswerPart[] {
  const parts: AnswerPart[] = [];
  const re = /\[\[(item|secret):([A-Za-z0-9_-]{1,80})(?::([A-Za-z0-9_.]{1,60}))?\]\]/g;
  let last = 0;
  for (let m = re.exec(answer); m; m = re.exec(answer)) {
    if (m.index > last) parts.push({ kind: 'text', text: answer.slice(last, m.index) });
    if (m[1] === 'item') parts.push({ kind: 'item', id: m[2]! });
    else if (m[3]) parts.push({ kind: 'secret', id: m[2]!, field: m[3] });
    last = m.index + m[0].length;
  }
  if (last < answer.length) parts.push({ kind: 'text', text: answer.slice(last) });
  // Plain text only: drop stray markdown emphasis the model may add.
  return parts.map((p) => (p.kind === 'text' ? { ...p, text: p.text.replace(/\*\*(.+?)\*\*/g, '$1') } : p));
}
