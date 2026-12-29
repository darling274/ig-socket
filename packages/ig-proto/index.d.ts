export type MessageType = 'text' | 'image' | 'video' | 'audio' | 'sticker' | 'reel' | 'media_share' | 'link' | 'music' | 'call' | 'meta_ai' | 'other';
export interface Sender { userId: string; username: string; fullName: string }
export interface MessageKey { remoteJid: string; id: string; fromMe: boolean; participant: string | null }
export interface MediaContent { url: string | null; caption: string | null }
export interface ImageContent extends MediaContent { urls: string[]; viewOnce: boolean }
export interface ShareContent extends MediaContent { mediaId: string | null }
export interface CallContent { action?: 'started' | 'answered' | 'missed' | 'ended' | 'rejected' | 'other'; kind?: string; caller?: string | null; text?: string }
export interface MessageContent {
  conversation?: string;
  extendedTextMessage?: { text: string; linkOnly: boolean };
  imageMessage?: ImageContent; videoMessage?: MediaContent; audioMessage?: MediaContent; stickerMessage?: MediaContent;
  reelMessage?: ShareContent; mediaShareMessage?: ShareContent; linkMessage?: MediaContent; musicMessage?: MediaContent;
  callMessage?: CallContent; metaAiMessage?: Record<string, unknown>; unknownMessage?: MediaContent;
}
export interface IGMessage {
  id: string; from: string; sender: Sender; key: MessageKey; message: MessageContent;
  type: MessageType; text: string | null; mediaUrl: string | null; isFromMe: boolean; viewOnce: boolean;
  contextInfo: { stanzaId: string; quotedMessage: unknown } | null;
  reactions: unknown[]; messageTimestamp: number | null; pushName: string | null; raw: unknown;
}
export const proto: {
  MessageType: Record<string, MessageType>;
  ContentKey: Record<MessageType, keyof MessageContent>;
  CallAction: Record<string, string>;
  ViewMode: { ONCE: 'once'; REPLAYABLE: 'replayable' };
  NoteAudience: { DEFAULT: 0 };
  getContentType(message: MessageContent): keyof MessageContent | undefined;
  fromCore(message: object): IGMessage;
};
