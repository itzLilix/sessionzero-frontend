import { sessionApi } from "../../../../api/axios";
import type {
	ChatMember,
	ChatMessage,
	ChatPermissions,
	ChatSummary,
	PinnedMessage,
	SessionChats,
	MessageAttachment,
} from "../../../../types/chat";

export async function fetchChatsList(
	sessionID: string,
): Promise<SessionChats> {
	const { data } = await sessionApi.get<SessionChats>(
		`/sessions/${sessionID}/chats`,
	);
	return data;
}

export type NewGroup = { title: string; memberIds: string[]; picture?: File };

export async function createGroupChat(
	sessionID: string,
	{ title, memberIds, picture }: NewGroup,
): Promise<ChatSummary> {
	const form = new FormData();
	form.append("kind", "group");
	form.append("title", title);
	memberIds.forEach((id) => form.append("memberIds", id));
	if (picture) form.append("picture", picture);
	const { data } = await sessionApi.post<ChatSummary>(
		`/sessions/${sessionID}/chats`,
		form,
	);
	return data;
}

/** Returns the pair's existing chat if there is one. */
export async function openDirectChat(
	sessionID: string,
	userID: string,
): Promise<ChatSummary> {
	const { data } = await sessionApi.post<ChatSummary>(
		`/sessions/${sessionID}/chats`,
		{ kind: "direct", memberIds: [userID] },
	);
	return data;
}

// --- messages ---------------------------------------------------------------

export interface MessagePage {
	messages: ChatMessage[];
	nextCursor?: string;
	hasMore: boolean;
}

export async function fetchMessages(
	chatID: string,
	params?: { before?: string; limit?: number },
): Promise<MessagePage> {
	const { data } = await sessionApi.get<MessagePage>(
		`/chats/${chatID}/messages`,
		{ params },
	);
	return data;
}

export type SendMessageBody = {
	body: string;
	replyToId?: string;
	attachmentIds?: string[];
	/** Makes the message a dice roll. */
	formula?: string;
	/** The same one when sending again, so that it isn't saved twice. */
	clientNonce?: string;
};

/** Uploads a file for a message still to be sent. */
export async function uploadFile(
	chatID: string,
	file: File,
	opts: {
		signal: AbortSignal;
		onProgress: (progress: number) => void;
		media?: { width?: number; height?: number; durationMs?: number };
	},
): Promise<MessageAttachment> {
	const { data } = await sessionApi.post<MessageAttachment>(
		`/chats/${chatID}/files`,
		file,
		{
			headers: {
				"Content-Type": "application/octet-stream",
				"X-File-Name": encodeURIComponent(file.name),
			},
			params: opts.media,
			signal: opts.signal,
			onUploadProgress: (e) => opts.onProgress(e.progress ?? 0),
		},
	);
	return data;
}

/** Deletes an uploaded file that was not sent. */
export async function discardFile(chatID: string, fileID: string) {
	await sessionApi.delete(`/chats/${chatID}/files/${fileID}`);
}

/** Where the browser gets the file from; download makes it save the file. */
export const fileUrl = (chatID: string, fileID: string, download?: boolean) =>
	sessionApi.getUri({
		url: `/chats/${chatID}/files/${fileID}`,
		params: { download: download ? 1 : undefined },
	});

/** Checks that the file can be had, refreshing an expired session on the way.
 * Plain links and images can neither do that nor report an error. */
export async function probeFile(chatID: string, fileID: string) {
	await sessionApi.head(`/chats/${chatID}/files/${fileID}`);
}

/** Has the browser save the file. */
export async function downloadFile(chatID: string, fileID: string) {
	await probeFile(chatID, fileID);
	const link = document.createElement("a");
	link.href = fileUrl(chatID, fileID, true);
	link.download = "";
	link.click();
}

export async function sendMessage(
	chatID: string,
	body: SendMessageBody,
): Promise<ChatMessage> {
	const { data } = await sessionApi.post<ChatMessage>(
		`/chats/${chatID}/messages`,
		body,
	);
	return data;
}

export async function fetchChatMembers(chatID: string): Promise<ChatMember[]> {
	const { data } = await sessionApi.get<ChatMember[]>(
		`/chats/${chatID}/members`,
	);
	return data;
}

export async function fetchChatPermissions(
	chatID: string,
): Promise<ChatPermissions> {
	const { data } = await sessionApi.get<ChatPermissions>(
		`/chats/${chatID}/permissions`,
	);
	return data;
}

export async function editMessageRest(
	chatID: string,
	messageId: string,
	body: string,
): Promise<ChatMessage> {
	const { data } = await sessionApi.patch<ChatMessage>(
		`/chats/${chatID}/messages/${messageId}`,
		{ body },
	);
	return data;
}

// Route exists but nothing in the UI calls it yet — the "Удалить"
// MessageAction is still a no-op. Wire this in when that's ready.
export async function deleteMessageRest(
	chatID: string,
	messageId: string,
): Promise<void> {
	await sessionApi.delete(`/chats/${chatID}/messages/${messageId}`);
}

export async function fetchPinnedMessages(
	chatID: string,
): Promise<PinnedMessage[]> {
	const { data } = await sessionApi.get<PinnedMessage[]>(
		`/chats/${chatID}/pins`,
	);
	return data;
}

export async function fetchMessageById(
	chatID: string,
	messageId: string,
): Promise<ChatMessage> {
	const { data } = await sessionApi.get<ChatMessage>(
		`/chats/${chatID}/messages/${messageId}`,
	);
	return data;
}

export async function pinMessageRest(
	chatID: string,
	messageId: string,
): Promise<PinnedMessage> {
	const { data } = await sessionApi.post<PinnedMessage>(
		`/chats/${chatID}/pins/${messageId}`,
	);
	return data;
}

export async function unpinMessageRest(
	chatID: string,
	messageId: string,
): Promise<void> {
	await sessionApi.delete(`/chats/${chatID}/pins/${messageId}`);
}
