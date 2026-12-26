import {
	useInfiniteQuery,
	useMutation,
	useQueries,
	useQuery,
	useQueryClient,
	type InfiniteData,
	type QueryClient,
} from "@tanstack/react-query";
import {
	createGroupChat,
	deleteMessageRest,
	editMessageRest,
	fetchChatMembers,
	fetchChatPermissions,
	fetchChatsList,
	fetchMessageById,
	fetchMessages,
	fetchPinnedMessages,
	openDirectChat,
	pinMessageRest,
	sendMessage,
	unpinMessageRest,
	type MessagePage,
	type NewGroup,
} from "./api";
import type {
	ChatMessage,
	ChatSummary,
	MessageAttachment,
	ReplySnippet,
	SessionChats,
} from "../../../../types/chat";
import useAuth from "../../../auth/useAuth";
import { useEffect } from "react";

export const ChatsListKey = {
	all: ["chats"] as const,
	session: (sessionID: string) =>
		[...ChatsListKey.all, "session", sessionID] as const,
};

export function useFetchChatsListQuery(sessionID: string) {
	return useQuery({
		queryKey: ChatsListKey.session(sessionID),
		queryFn: () => fetchChatsList(sessionID),
		enabled: !!sessionID,
	});
}

/** Lists the chat right away, so that it can be opened before the refetch. */
function useShowChat(sessionID: string) {
	const queryClient = useQueryClient();
	return (chat: ChatSummary) => {
		queryClient.setQueryData<SessionChats>(
			ChatsListKey.session(sessionID),
			(old) =>
				!old || old.chats.some((c) => c.id === chat.id)
					? old
					: { ...old, chats: [chat, ...old.chats] },
		);
		queryClient.invalidateQueries({ queryKey: ChatsListKey.all });
		// Opening a chat may bring a departed side back to it.
		queryClient.invalidateQueries({
			queryKey: ChatPermissionsKey.chat(chat.id),
		});
	};
}

export function useCreateGroupMutation(sessionID: string) {
	return useMutation({
		mutationFn: (group: NewGroup) => createGroupChat(sessionID, group),
		onSuccess: useShowChat(sessionID),
	});
}

export function useOpenDirectMutation(sessionID: string) {
	return useMutation({
		mutationFn: (userID: string) => openDirectChat(sessionID, userID),
		onSuccess: useShowChat(sessionID),
	});
}

// --- messages ---------------------------------------------------------------

export const MessagesKey = {
	all: ["messages"] as const,
	chat: (chatID: string) => [...MessagesKey.all, "chat", chatID] as const,
	one: (chatID: string, id: string) =>
		[...MessagesKey.chat(chatID), "one", id] as const,
};

const OPTIMISTIC_PREFIX = "optimistic-";

export const optimisticId = (clientNonce: string) =>
	OPTIMISTIC_PREFIX + clientNonce;

export const isOptimistic = (m: ChatMessage) =>
	m.id.startsWith(OPTIMISTIC_PREFIX);

/** Puts a message into the cached history in place of its earlier version or of
 * its optimistic copy, or adds it as the newest one. */
export function upsertMessage(
	queryClient: QueryClient,
	chatID: string,
	incoming: ChatMessage,
) {
	const tempId = incoming.clientNonce && optimisticId(incoming.clientNonce);
	queryClient.setQueryData<InfiniteData<MessagePage>>(
		MessagesKey.chat(chatID),
		(old) => {
			if (!old || old.pages.length === 0) return old;

			// A refetch may have brought the saved message next to its
			// optimistic copy, so only the first match is kept.
			let replaced = false;
			const pages = old.pages.map((page) => ({
				...page,
				messages: page.messages.flatMap((m) => {
					if (m.id !== incoming.id && m.id !== tempId) return [m];
					if (replaced) return [];
					replaced = true;
					return [incoming];
				}),
			}));

			if (replaced) return { ...old, pages };

			// Genuinely new message from someone else — pages[0] holds the
			// newest messages (pagination pages backward via `before`),
			// so a live message always belongs at the front of page 0.
			const [latest, ...rest] = pages;
			return {
				...old,
				pages: [
					{ ...latest, messages: [incoming, ...latest.messages] },
					...rest,
				],
			};
		},
	);
}

/** Offers to send an optimistic message again, if it still is one. */
export function markFailed(
	queryClient: QueryClient,
	chatID: string,
	clientNonce: string,
) {
	const tempId = optimisticId(clientNonce);
	queryClient.setQueryData<InfiniteData<MessagePage>>(
		MessagesKey.chat(chatID),
		(old) => {
			if (!old?.pages.some((p) => p.messages.some((m) => m.id === tempId)))
				return old;
			return {
				...old,
				pages: old.pages.map((page) => ({
					...page,
					messages: page.messages.map((m) =>
						m.id === tempId ? { ...m, failed: true } : m,
					),
				})),
			};
		},
	);
}

export function removeMessage(
	queryClient: QueryClient,
	chatID: string,
	messageId: string,
) {
	let removed: ChatMessage | undefined;
	queryClient.setQueryData<InfiniteData<MessagePage>>(
		MessagesKey.chat(chatID),
		(old) => {
			if (!old) return old;
			return {
				...old,
				pages: old.pages.map((page) => ({
					...page,
					messages: page.messages.filter((m) => {
						if (m.id === messageId) {
							removed = m;
							return false;
						}
						return true;
					}),
				})),
			};
		},
	);
	return removed;
}

export function useMessagesQuery(chatID: string) {
	const queryClient = useQueryClient();
	return useInfiniteQuery({
		queryKey: MessagesKey.chat(chatID),
		queryFn: async ({ pageParam }) => {
			const page = await fetchMessages(chatID, { before: pageParam });
			page.messages.forEach((m) =>
				queryClient.setQueryData(MessagesKey.one(chatID, m.id), m),
			);
			if (pageParam) return page;

			// The server doesn't know the messages still being sent or failed;
			// a refetch must not wipe them. Those it does know only missed
			// their confirmation.
			const saved = new Set(page.messages.map((m) => m.clientNonce));
			const unsent =
				queryClient
					.getQueryData<InfiniteData<MessagePage>>(
						MessagesKey.chat(chatID),
					)
					?.pages.flatMap((p) =>
						p.messages.filter(
							(m) => isOptimistic(m) && !saved.has(m.clientNonce),
						),
					) ?? [];
			return { ...page, messages: [...unsent, ...page.messages] };
		},
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (lastPage) =>
			lastPage.hasMore ? lastPage.nextCursor : undefined,
		enabled: !!chatID,
		select: (data) => ({
			pageParams: data.pageParams,
			pages: data.pages,
			messages: data.pages.flatMap((p) => p.messages),
		}),
	});
}

export function useResolveMessages(
	chatID: string,
	ids: string[],
	seed?: Record<string, ChatMessage>,
) {
	const queryClient = useQueryClient();

	useEffect(() => {
		if (!seed) return;
		Object.values(seed).forEach((m) =>
			queryClient.setQueryData(MessagesKey.one(chatID, m.id), m),
		);
	}, [seed, chatID, queryClient]);

	return useQueries({
		queries: ids.map((id) => ({
			queryKey: MessagesKey.one(chatID, id),
			queryFn: () => fetchMessageById(chatID, id), // fallback; rarely hits network since seed/scroll usually beat it
			initialData: seed?.[id],
			staleTime: Infinity,
		})),
	});
}

export function useMessage(chatId: string, id?: string) {
	const [result] = useResolveMessages(chatId, id ? [id] : []);
	return result?.data;
}

export type NewMessage = {
	body: string;
	replyTo?: ReplySnippet;
	attachments?: MessageAttachment[];
	/** Makes the message a dice roll. */
	formula?: string;
	clientNonce: string;
};

// Messages sent at once are sorted by time, so their copies need distinct ones.
let lastOptimisticAt = 0;

/** The copy shown until the message is saved. */
export const optimisticMessage = (
	{ formula, ...message }: NewMessage,
	senderId = "",
): ChatMessage => ({
	...message,
	id: optimisticId(message.clientNonce),
	senderId,
	roll: formula ? { formula } : undefined,
	createdAt: new Date(
		(lastOptimisticAt = Math.max(Date.now(), lastOptimisticAt + 1)),
	).toISOString(),
});

export function useSendMessageRest(chatID: string) {
	const queryClient = useQueryClient();
	const { user } = useAuth();

	return useMutation({
		// One at a time, so that messages are saved in the order sent.
		scope: { id: `send-${chatID}` },
		mutationFn: ({
			body,
			replyTo,
			attachments,
			formula,
			clientNonce,
		}: NewMessage) =>
			sendMessage(chatID, {
				body,
				replyToId: replyTo?.messageId,
				attachmentIds: attachments?.map((a) => a.id),
				formula,
				clientNonce,
			}),

		onMutate: async (message) => {
			await queryClient.cancelQueries({
				queryKey: MessagesKey.chat(chatID),
			});
			upsertMessage(
				queryClient,
				chatID,
				optimisticMessage(message, user?.id),
			);
		},

		// Kept, since it may have been saved with only the response lost;
		// sending it again is then safe, unlike typing it anew.
		onError: (_err, { clientNonce }) =>
			markFailed(queryClient, chatID, clientNonce),

		onSuccess: (saved) => upsertMessage(queryClient, chatID, saved),
	});
}

export const ChatPermissionsKey = {
	all: ["chatPermissions"] as const,
	chat: (chatID: string) =>
		[...ChatPermissionsKey.all, "chat", chatID] as const,
};

export function usePermissionsQuery(chatID: string) {
	return useQuery({
		queryKey: ChatPermissionsKey.chat(chatID),
		queryFn: () => fetchChatPermissions(chatID),
		enabled: !!chatID,
		// Permissions change rarely and there's no role-management UI
		// yet to trigger a change mid-session — avoid refetching on
		// every window focus. Revisit (shorter staleTime or explicit
		// invalidation) once role/permission editing exists.
		staleTime: 5 * 60 * 1000,
	});
}

export const ChatMembersKey = {
	all: ["chatMembers"] as const,
	chat: (chatID: string) => [...ChatMembersKey.all, "chat", chatID] as const,
};

export function useChatMembersQuery(chatID: string, enabled: boolean) {
	return useQuery({
		queryKey: ChatMembersKey.chat(chatID),
		queryFn: () => fetchChatMembers(chatID),
		enabled,
		// useUserEvents reloads them when they change.
		staleTime: 5 * 60 * 1000,
	});
}

export const PinnedMessagesKey = {
	chat: (chatID: string) => ["chat", chatID, "pinnedMessages"] as const,
};

export function usePinnedMessagesQuery(chatID: string) {
	return useQuery({
		queryKey: PinnedMessagesKey.chat(chatID),
		queryFn: () => fetchPinnedMessages(chatID),
	});
}

// Fallback-only — on the socket-open path useComposerSend patches the
// cache directly (patchMessage/upsertPinnedMessage/removePinnedMessage in
// socket.ts) and only falls back to these mutations when the socket is
// down or the send call itself failed synchronously.
export function useEditMessageMutation(chatID: string) {
	return useMutation({
		mutationFn: ({
			messageId,
			body,
		}: {
			messageId: string;
			body: string;
		}) => editMessageRest(chatID, messageId, body),
	});
}

export function usePinMessageMutation(chatID: string) {
	return useMutation({
		mutationFn: (messageId: string) => pinMessageRest(chatID, messageId),
	});
}

export function useUnpinMessageMutation(chatID: string) {
	return useMutation({
		mutationFn: (messageId: string) => unpinMessageRest(chatID, messageId),
	});
}

export function useDeleteMessageMutation(chatID: string) {
	return useMutation({
		mutationFn: (messageId: string) => deleteMessageRest(chatID, messageId),
	});
}
