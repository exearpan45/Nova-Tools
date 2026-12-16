/**
 * Ask NOVA conversation backup helpers. Pure and unit tested.
 * Backups are plain JSON files made in the browser. No server is used.
 */

export interface StoredLink { label: string; path: string; }
export interface StoredMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  steps?: string[];
  links?: StoredLink[];
  meta?: string;
  error?: boolean;
  time: number;
  downloadUrl?: string;
  downloadName?: string;
}
export interface StoredConversation { id: string; title: string; messages: StoredMessage[]; updated: number; }

export const BACKUP_APP = 'NOVA Tools — Ask NOVA';
export const BACKUP_VERSION = 1;
const MAX_CONVERSATIONS = 20;
const MAX_MESSAGES = 400;

export function conversationsToBackup(conversations: StoredConversation[], now = new Date()): string {
  return JSON.stringify({
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    conversations: conversations.slice(0, MAX_CONVERSATIONS).map((conversation) => ({
      id: conversation.id,
      title: conversation.title,
      updated: conversation.updated,
      messages: conversation.messages.map((message) => ({
        id: message.id,
        role: message.role,
        text: message.text,
        steps: message.steps,
        links: message.links?.map((link) => ({ label: link.label, path: link.path })),
        meta: message.meta,
        error: message.error,
        time: message.time,
        downloadName: message.downloadName,
      })),
    })),
  }, null, 2);
}

const cleanMessage = (raw: unknown): StoredMessage | null => {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (item.role !== 'user' && item.role !== 'assistant') return null;
  if (typeof item.text !== 'string' || !item.text) return null;
  const message: StoredMessage = {
    id: typeof item.id === 'string' && item.id ? item.id.slice(0, 80) : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role: item.role,
    text: item.text.slice(0, 200000),
    time: typeof item.time === 'number' && Number.isFinite(item.time) ? item.time : Date.now(),
  };
  if (Array.isArray(item.steps)) message.steps = item.steps.filter((step): step is string => typeof step === 'string').slice(0, 50).map((step) => step.slice(0, 2000));
  if (Array.isArray(item.links)) {
    message.links = item.links
      .filter((link): link is Record<string, unknown> => Boolean(link) && typeof link === 'object')
      .filter((link) => typeof link.label === 'string' && typeof link.path === 'string' && link.path.startsWith('/'))
      .slice(0, 10)
      .map((link) => ({ label: String(link.label).slice(0, 120), path: String(link.path).slice(0, 300) }));
  }
  if (typeof item.meta === 'string') message.meta = item.meta.slice(0, 300);
  if (item.error === true) message.error = true;
  if (typeof item.downloadName === 'string') message.downloadName = item.downloadName.slice(0, 200);
  return message;
};

/** Read and check a backup file. Throws an Error with a readable message. */
export function parseConversationsBackup(text: string): StoredConversation[] {
  let data: unknown;
  try { data = JSON.parse(text); }
  catch { throw new Error('The file is not valid JSON. Choose a backup file exported by Ask NOVA.'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('This is not an Ask NOVA backup file.');
  const record = data as Record<string, unknown>;
  if (record.app !== BACKUP_APP) throw new Error('This file was not exported by Ask NOVA. Choose the right backup file.');
  if (record.version !== BACKUP_VERSION) throw new Error('This backup uses a version that this page cannot read.');
  if (!Array.isArray(record.conversations)) throw new Error('The backup has no conversations.');
  const conversations: StoredConversation[] = [];
  record.conversations.slice(0, MAX_CONVERSATIONS).forEach((raw, index) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
    const item = raw as Record<string, unknown>;
    if (!Array.isArray(item.messages)) return;
    const messages = item.messages.slice(0, MAX_MESSAGES).map(cleanMessage).filter((message): message is StoredMessage => message !== null);
    if (!messages.length) return;
    conversations.push({
      id: typeof item.id === 'string' && item.id ? `imported-${item.id.slice(0, 60)}-${index}` : `imported-${Date.now()}-${index}`,
      title: typeof item.title === 'string' && item.title.trim() ? item.title.trim().slice(0, 120) : 'Imported conversation',
      messages,
      updated: typeof item.updated === 'number' && Number.isFinite(item.updated) ? item.updated : Date.now(),
    });
  });
  if (!conversations.length) throw new Error('The backup file contains no usable conversations.');
  return conversations;
}

/** Merge imported conversations into the current list, newest first, without duplicates. */
export function mergeConversations(current: StoredConversation[], imported: StoredConversation[]): StoredConversation[] {
  const seen = new Set(imported.map((conversation) => conversation.id));
  return [...imported, ...current.filter((conversation) => !seen.has(conversation.id))]
    .sort((a, b) => b.updated - a.updated)
    .slice(0, MAX_CONVERSATIONS);
}

export function conversationToMarkdown(conversation: StoredConversation, now = new Date()): string {
  const lines = [
    `# ${conversation.title || 'Ask NOVA conversation'}`,
    '',
    `_Exported from NOVA Tools on ${now.toISOString().slice(0, 10)}_`,
    '',
  ];
  for (const message of conversation.messages) {
    lines.push(message.role === 'user' ? '**You:**' : '**Ask NOVA:**', '', message.text, '');
    if (message.steps?.length) {
      lines.push('Steps:', ...message.steps.map((step) => `- ${step}`), '');
    }
  }
  return lines.join('\n').trim() + '\n';
}
