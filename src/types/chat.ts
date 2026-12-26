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

export type RollTerm = {
	negative?: boolean;
	constant?: number;
	/** Missing for a constant. */
	sides?: number;
	/** Dropped dice don't count towards the total. */
	dice?: { value: number; dropped?: boolean }[];
};

export type RollSummary = {
	formula: string;
	/** Missing until the server has rolled. */
	total?: number;
};

export type MessageRoll = RollSummary & { terms?: RollTerm[] };

const rollText = ({ formula, total }: RollSummary) =>
	`🎲 ${formula}${total === undefined ? "" : ` = ${total}`}`;

/** What a message from the system tells about. Mirrors dtos.ChatEvent. */
export type ChatEvent = {
	type:
		| "session_started"
		| "session_completed"
		| "session_cancelled"
		| "session_reopened"
		| "session_rescheduled"
		| "session_relocated"
		| "session_tied"
		| "session_untied"
		| "player_joined"
		| "player_added"
		| "player_left"
		| "player_kicked"
		| "group_created"
		| "member_added"
		| "member_left"
		| "member_removed";
	actorId?: string;
	userIds?: string[];
	/** Set where the chat has several sessions. */
	sessionTitle?: string;
	from?: string;
	to?: string;
	format?: "online" | "offline";
	address?: string;
	/** Those involved whose names are known. */
	users?: Record<string, IUserBrief>;
};

/** What stands for a message where only one line of it fits. */
export function messagePreview(
	body?: string,
	attachments?: AttachmentSummary,
	roll?: RollSummary,
): string {
	const text = body?.slice(0, 200);
	if (roll) return [rollText(roll), text].filter(Boolean).join(" · ");
	return text || (attachments ? attachmentsText(attachments) : "");
}

type MessageBody = Pick<ChatMessage, "body" | "mentions">;

/** The text of a message in pieces. Those that mention someone have a ref, as it
 * is in the body, and a username unless it is everyone or an unknown user. */
export function splitMentions({
	body,
	mentions,
}: MessageBody): { text: string; ref?: string; username?: string }[] {
	return body
		.split(/(<@(?:all|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})>)/)
		.map((text, i) => {
			if (i % 2 === 0) return { text };
			if (text === "<@all>") return { text: "@all", ref: text };
			const username = mentions?.find(
				(m) => text === `<@${m.id}>`,
			)?.username;
			return { text: `@${username ?? "неизвестный"}`, ref: text, username };
		})
		.filter((part) => part.text);
}

export const plainBody = (message: MessageBody) =>
	splitMentions(message)
		.map((part) => part.text)
		.join("");

/** What to edit the message as. References to unknown users stay as they are,
 * so that saving the text doesn't lose them. */
export const editableBody = (message: MessageBody) =>
	splitMentions(message)
		.map((part) =>
			part.ref && part.ref !== "<@all>" && !part.username
				? part.ref
				: part.text,
		)
		.join("");

export const snippetOf = (message: ChatMessage): ReplySnippet => ({
	messageId: message.id,
	senderId: message.senderId,
	contentPreview: plainBody(message).slice(0, 200),
	attachments: summarizeAttachments(message.attachments),
	roll: message.roll,
	event: message.event,
});

export type ChatLastMessage = {
	senderId: string;
	body: string;
	attachments?: AttachmentSummary;
	roll?: RollSummary;
	event?: ChatEvent;
};

export const ChatRole = {
	Owner: "owner",
	Admin: "admin",
	Member: "member",
} as const;

export type ChatRole = (typeof ChatRole)[keyof typeof ChatRole];

export type ChatMember = {
	userId: string;
	role: ChatRole;
	joinedAt: string;
	lastReadId?: string;
};

export type ReplySnippet = {
	messageId: string;
	senderId: string;
	contentPreview?: string;
	attachments?: AttachmentSummary;
	roll?: RollSummary;
	event?: ChatEvent;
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
	/** Empty for an event. */
	senderId: string;
	/** Makes the message one from the system, without anything else. */
	event?: ChatEvent;
	/** Refers to mentioned users as <@id>, and to everyone as <@all>. */
	body: string;
	replyTo?: ReplySnippet;
	attachments?: MessageAttachment[];
	/** Makes the message a dice roll with the body as its caption. */
	roll?: MessageRoll;
	/** Those mentioned in the body whose names are known. */
	mentions?: { id: string; username: string }[];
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
