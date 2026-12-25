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

/** The files of a message, for its one-line preview. */
export type AttachmentSummary = {
	count: number;
	/** "file" also stands for files of different kinds. */
	kind: "image" | "video" | "audio" | "file";
	/** Set for a single file. */
	fileName?: string;
};

export function summarizeAttachments(
	attachments: MessageAttachment[] = [],
): AttachmentSummary | undefined {
	if (attachments.length === 0) return;
	const kinds = new Set(
		attachments.map(({ mimeType }) => {
			const kind = mimeType.split("/")[0];
			return kind === "image" || kind === "video" || kind === "audio"
				? kind
				: "file";
		}),
	);
	return {
		count: attachments.length,
		kind: kinds.size === 1 ? [...kinds][0] : "file",
		fileName: attachments.length === 1 ? attachments[0].fileName : undefined,
	};
}

const MEDIA_NAMES = { image: "Фото", video: "Видео", audio: "Аудио" };
const FILES_PLURAL: Partial<Record<Intl.LDMLPluralRule, string>> = {
	one: "файл",
	few: "файла",
};
const pluralRules = new Intl.PluralRules("ru");

function attachmentsText({ count, kind, fileName }: AttachmentSummary) {
	if (kind !== "file")
		return count === 1
			? MEDIA_NAMES[kind]
			: `${count} ${MEDIA_NAMES[kind].toLowerCase()}`;
	if (count === 1) return fileName || "Файл";
	return `${count} ${FILES_PLURAL[pluralRules.select(count)] ?? "файлов"}`;
}

/** What stands for a message where only one line of it fits. */
export function messagePreview(
	body?: string,
	attachments?: AttachmentSummary,
): string {
	return (
		body?.slice(0, 200) || (attachments ? attachmentsText(attachments) : "")
	);
}

export type ChatLastMessage = {
	senderId: string;
	body: string;
	attachments?: AttachmentSummary;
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
	attachments?: AttachmentSummary;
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
