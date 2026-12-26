import { useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useReconnectingSocket } from "../../../../api/useReconnectingSocket";
import type { ChatLastMessage, SessionChats } from "../../../../types/chat";
import { ChatMembersKey, ChatPermissionsKey, ChatsListKey } from "./queries";

// Mirrors chatws/user.go.
type UserEvent =
	| {
			type: "activity";
			chatId: string;
			payload: {
				lastMessage: ChatLastMessage;
				lastMessageAt: string;
			} | null;
	  }
	| { type: "chats_changed"; chatId: string; payload: null };

const lastActivity = (chat: SessionChats["chats"][number]) =>
	new Date(chat.lastMessageAt ?? chat.createdAt).getTime();

/** Keeps the chat lists up to date through the user's personal connection,
 * including chats that are not open. Mount once. */
export function useUserEvents(userId: string | undefined) {
	const queryClient = useQueryClient();
	// Chats of other games: looked up once, then their activity is ignored.
	const looked = useRef(new Set<string>());

	const reload = () => {
		looked.current.clear();
		queryClient.invalidateQueries({ queryKey: ChatsListKey.all });
		queryClient.invalidateQueries({ queryKey: ChatPermissionsKey.all });
		queryClient.invalidateQueries({ queryKey: ChatMembersKey.all });
	};

	const onMessage = (message: unknown) => {
		const event = message as UserEvent;
		if (event.type === "chats_changed") return reload();
		if (event.type !== "activity") return;

		const { chatId, payload } = event;
		let complete = false;
		queryClient.setQueriesData<SessionChats>(
			{ queryKey: ChatsListKey.all },
			(old) => {
				if (!old?.chats.some((c) => c.id === chatId)) return old;
				if (!payload) return old;
				const { event, senderId } = payload.lastMessage;
				complete = !!event || !!old.users[senderId];
				return {
					...old,
					chats: old.chats
						.map((c) => (c.id === chatId ? { ...c, ...payload } : c))
						.sort((a, b) => lastActivity(b) - lastActivity(a)),
				};
			},
		);
		if (complete) return;

		const listed = queryClient
			.getQueriesData<SessionChats>({ queryKey: ChatsListKey.all })
			.some(([, data]) => data?.chats.some((c) => c.id === chatId));
		if (!listed) {
			if (looked.current.has(chatId)) return;
			looked.current.add(chatId);
		}
		queryClient.invalidateQueries({ queryKey: ChatsListKey.all });
	};

	useReconnectingSocket(userId ? "/ws/me" : null, {
		onMessage,
		onReconnect: reload,
	});
}
