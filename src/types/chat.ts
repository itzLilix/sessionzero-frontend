import type { IUserBrief } from "./userCard";

export const ChatKind = {
	General: "general",
	Direct: "direct",
	Group: "group",
} as const;

export type ChatKind = (typeof ChatKind)[keyof typeof ChatKind];

export type ChatSummary = {
	id: string;
	sessionId?: string;
	campaignId?: string;
	kind: ChatKind;
	title?: string;
	pictureUrl?: string;
	archivedAt?: string;
	lastMessageAt?: string;
	createdAt: string;
	otherUserId?: string;
	lastMessage?: ChatLastMessage;
};

/** What the chat page of a session needs. */
export type SessionChats = {
	chats: ChatSummary[];
	/** Ids of everyone who can be added to a chat here. */
	participants: string[];
	/** Also covers people who have left but still have messages. */
	users: Record<string, IUserBrief>;
};

export function getChatTitle(
	chat: ChatSummary,
	users: Record<string, IUserBrief>,
): string {
	const title = chat.title?.trim();
	if (title) return title;
	if (chat.kind === ChatKind.General) return "Общий чат";
	if (chat.otherUserId)
		return users[chat.otherUserId]?.displayName ?? "неизвестный";
	return "Чат без названия";
}

/** What stands for a message where only one line of it fits. */
export function messagePreview(body?: string): string {
	// A message without a text always has files.
	return body?.slice(0, 200) || "Вложение";
}

export type ChatLastMessage = {
	senderId: string;
	body: string;
	hasAttachment: boolean;
};

export const ChatRole = {
	Owner: "owner",
	Admin: "admin",
	Member: "member",
} as const;

export type ChatRole = (typeof ChatRole)[keyof typeof ChatRole];

export type ChatMember = {
	UserId: string;
	Role: ChatRole;
	JoinedAt: string;
	LastReadId?: string;
};

export type ReplySnippet = {
	messageId: string;
	senderId: string;
	contentPreview?: string;
	deleted?: boolean;
};

export type MessageAttachment = {
	id: string;
	fileName: string;
	mimeType: string;
	sizeBytes: number;
	/** In pixels, for images and videos. */
	width?: number;
	height?: number;
	/** For audio and videos. */
	durationMs?: number;
};

export type ChatMessage = {
	id: string;
	senderId: string;
	body: string;
	replyTo?: ReplySnippet;
	attachments?: MessageAttachment[];
	mentionedUserIds?: string[];
	createdAt: string;
	editedAt?: string;
	failed?: boolean;
	pending?: boolean;
	clientNonce?: string;
};

export type ChatPermissions = {
	role: ChatRole;
	canSendMessages: boolean;
	canSendFiles: boolean;
	canPinMessages: boolean;
	canChangeInfo: boolean;
	canAddMembers: boolean;
	canRemoveMembers: boolean;
	canDeleteMessages: boolean;
	canManageRoles: boolean;
	canManagePermissions: boolean;
};

export type PinnedMessage = {
	messageId: string;
	pinnedBy: string;
	pinnedAt: string;
	order_index?: number;
};
