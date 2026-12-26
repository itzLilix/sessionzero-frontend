import {
	createContext,
	useContext,
	useEffect,
	useId,
	useImperativeHandle,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	type Ref,
	type RefObject,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import clsx from "clsx";
import AddButton from "../../../../components/ui/AddButton";
import AvatarImage from "../../../../components/ui/AvatarImage";
import Icon from "../../../../components/ui/Icon";
import { useSessionRole } from "../../SessionContext";
import type { IUserBrief } from "../../../../types/userCard";
import {
	ChatKind,
	getChatTitle,
	editableBody,
	messagePreview,
	snippetOf,
	type ChatEvent,
	type ChatSummary,
	type ChatMessage,
	type ReplySnippet,
	type ChatPermissions,
	type PinnedMessage,
} from "../../../../types/chat";
import {
	useChatMembersQuery,
	useFetchChatsListQuery,
	useMessage,
	isOptimistic,
	useMessagesQuery,
	usePermissionsQuery,
	usePinnedMessagesQuery,
	useResolveMessages,
	type NewMessage,
} from "./queries";
import useAuth from "../../../auth/useAuth";
import { useComposerSend } from "./socket";
import EmptyState from "../../../../components/ui/EmptyState";
import CreateChatModal from "./CreateChatModal";
import { MessageAttachments, UploadTray } from "./Attachments";
import MentionSuggestions from "./MentionSuggestions";
import {
	isMentioned,
	mentionAtCaret,
	mentionOptionId,
	mentionOptions,
	type MentionOption,
} from "./mentions";
import MessageText from "./MessageText";
import { isTooLong, MAX_MESSAGE_LENGTH, splitMessage } from "./messageLength";
import EventText from "./EventText";
import RollCard from "./RollCard";
import RollPanel from "./RollPanel";
import { useFileDrop } from "./useFileDrop";
import { useUploads } from "./uploads";
import CloseButton from "../../../../components/ui/CloseButton";
import { useInView } from "react-intersection-observer";

/** How long a message stays highlighted. */
const FLASH_MS = 1200;

type ChatData = {
	users: Record<string, IUserBrief>;
	currentUserId?: string;
};

const ChatDataContext = createContext<ChatData | null>(null);

function useChatData(): ChatData {
	const ctx = useContext(ChatDataContext);
	if (!ctx)
		throw new Error("useChatData must be used within ChatDataContext");
	return ctx;
}

const CurrentChatContext = createContext<string | null>(null);
function useCurrentChatId(): string {
	const ctx = useContext(CurrentChatContext);
	if (!ctx)
		throw new Error("useCurrentChatId must be used within Conversation");
	return ctx;
}

function displayNameOf(users: Record<string, IUserBrief>, id: string): string {
	return users[id]?.displayName ?? "неизвестный";
}

function AuthorName({
	users,
	id,
}: {
	users: Record<string, IUserBrief>;
	id: string;
}) {
	const user = users[id];
	if (!user) {
		return (
			<span className="text-(--text-secondary) font-bold">
				{displayNameOf(users, id)}
			</span>
		);
	}
	return (
		<Link
			className="text-(--text-primary) font-bold hover:underline"
			to={"/users/" + user.username}
		>
			{displayNameOf(users, id)}
		</Link>
	);
}

/** One line of a message. */
function SnippetText({
	snippet: { contentPreview, attachments, roll, event },
}: {
	snippet: Pick<
		ReplySnippet,
		"contentPreview" | "attachments" | "roll" | "event"
	>;
}) {
	if (event) return <EventText event={event} />;
	return messagePreview(contentPreview, attachments, roll);
}

function SnippetAuthor({ snippet }: { snippet: ReplySnippet }) {
	const { users } = useChatData();
	const { t } = useTranslation("chatEvents");
	return snippet.event ? t("title") : displayNameOf(users, snippet.senderId);
}

function formatMessageTime(iso: string): string {
	const d = new Date(iso);
	if (isNaN(d.getTime())) return "";
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ChatTab() {
	const { sessionData } = useSessionRole();
	const { user } = useAuth();
	const currentUserId = user?.id;

	const { data: chatsData } = useFetchChatsListQuery(sessionData.session.id);
	const fetchedChats = chatsData?.chats ?? [];
	const users = useMemo(
		() => ({ ...sessionData.users, ...chatsData?.users }),
		[sessionData.users, chatsData?.users],
	);

	const [searchParams, setSearchParams] = useSearchParams();
	const paramChatId = searchParams.get("c");
	const active = fetchedChats.find((c) => c.id === paramChatId) ?? null;

	const selectChat = (id: string) => {
		setSearchParams(
			(prev) => {
				const next = new URLSearchParams(prev);
				next.set("c", id);
				return next;
			},
			{ replace: false },
		);
	};

	const data = useMemo<ChatData>(
		() => ({ users, currentUserId }),
		[users, currentUserId],
	);

	return (
		<ChatDataContext.Provider value={data}>
			<div className="flex gap-4 h-full min-h-0">
				<ChatList
					chats={fetchedChats}
					participants={chatsData?.participants ?? []}
					activeId={active?.id}
					onSelect={selectChat}
				/>
				{active ? (
					<Conversation chat={active} />
				) : (
					<EmptyState
						text="Выберите чат"
						className="flex-1"
					></EmptyState>
				)}
			</div>
		</ChatDataContext.Provider>
	);
}

function ChatList({
	chats,
	participants,
	activeId,
	onSelect,
}: {
	chats: ChatSummary[];
	participants: string[];
	activeId?: string;
	onSelect: (id: string) => void;
}) {
	const { users, currentUserId } = useChatData();
	const [createOpen, setCreateOpen] = useState(false);

	return (
		<div className="w-1/3 min-w-0 flex flex-col gap-3 overflow-y-auto pr-1">
			{chats.map((chat) => (
				<ChatListItem
					key={chat.id}
					chat={chat}
					isActive={chat.id === activeId}
					onClick={() => onSelect(chat.id)}
				/>
			))}

			<AddButton
				className="self-center mt-1"
				onClick={() => setCreateOpen(true)}
			/>

			{createOpen && (
				<CreateChatModal
					people={participants
						.filter((id) => id !== currentUserId)
						.flatMap((id) => users[id] ?? [])}
					onClose={() => setCreateOpen(false)}
					onCreated={(chat) => {
						setCreateOpen(false);
						onSelect(chat.id);
					}}
				/>
			)}
		</div>
	);
}

function ChatListItem({
	chat,
	isActive,
	onClick,
}: {
	chat: ChatSummary;
	isActive: boolean;
	onClick: () => void;
}) {
	const { users } = useChatData();
	return (
		<button
			type="button"
			onClick={onClick}
			className={clsx(
				"text-left rounded-xl p-4 border bg-(--bg-card) flex items-center gap-3 transition-colors relative cursor-pointer ml-3",
				isActive
					? "text-(--text-primary) border-(--accent) before:absolute before:inset-y-0 before:-left-3 before:w-1 before:bg-(--accent) before:rounded-lg"
					: "text-(--text-primary) border-(--border) hover:bg-(--bg-elevated)",
			)}
		>
			<ChatAvatar chat={chat} />
			<div className="min-w-0 flex-1">
				<p className="truncate text-(--text-primary)">
					{getChatTitle(chat, users)}
				</p>
				<ChatPreview chat={chat} />
			</div>
		</button>
	);
}

function ChatPreview({ chat }: { chat: ChatSummary }) {
	const last = chat.lastMessage;
	if (!last) {
		return (
			<p className="truncate text-sm text-(--text-secondary)">
				Нет сообщений
			</p>
		);
	}
	return (
		<p className="truncate text-sm text-(--text-secondary)">
			<SenderPrefix
				message={last}
				isDirect={chat.kind === ChatKind.Direct}
			/>
			<SnippetText snippet={{ ...last, contentPreview: last.body }} />
		</p>
	);
}

/** Who wrote the message shown in one line, where that isn't obvious. */
function SenderPrefix({
	message: { senderId, event },
	isDirect,
}: {
	message: Pick<ChatMessage, "senderId" | "event">;
	isDirect: boolean;
}) {
	const { users, currentUserId } = useChatData();
	const sender = event
		? null
		: senderId === currentUserId
			? "Вы"
			: isDirect
				? null
				: displayNameOf(users, senderId);

	return (
		sender && (
			<span className="text-(--text-secondary) font-bold">
				{sender}:{" "}
			</span>
		)
	);
}

function ChatAvatar({ chat }: { chat: ChatSummary }) {
	const { users } = useChatData();
	if (chat.pictureUrl) {
		return (
			<div className="shrink-0">
				<AvatarImage
					src={chat.pictureUrl}
					alt={getChatTitle(chat, users)}
					size="md"
				/>
			</div>
		);
	}
	if (!chat.otherUserId) {
		return (
			<div className="w-10 h-10 shrink-0 rounded-full bg-(--bg-elevated) border border-(--border) flex items-center justify-center text-(--accent)">
				<Icon name={"groups"} className="text-xl!" />
			</div>
		);
	}
	return (
		<div className="shrink-0">
			<AvatarImage
				src={users[chat.otherUserId]?.avatarUrl}
				alt={getChatTitle(chat, users)}
				size="md"
			/>
		</div>
	);
}

function Conversation({ chat }: { chat: ChatSummary }) {
	const { users } = useChatData();
	const messagesQuery = useMessagesQuery(chat.id);
	const messages = messagesQuery.data?.messages ?? [];
	const sortedMessages = useMemo(() => {
		const confirmed = messages
			.sort(
				(a, b) =>
					new Date(a.createdAt).getTime() -
					new Date(b.createdAt).getTime(),
			)
			.filter((m) => !isOptimistic(m));
		const pending = messages.filter(isOptimistic);
		pending.forEach((m) => (m.pending = true));
		return [...confirmed, ...pending];
	}, [messages]);
	const messageById = useMemo(
		() => Object.fromEntries(messages.map((m) => [m.id, m])),
		[messages],
	);

	const { data: permissions } = usePermissionsQuery(chat.id);
	const { send, retry, cancelFailed, edit, pin, unpin, deleteMessage } =
		useComposerSend(chat.id);

	const { data: pinnedMessages = [] } = usePinnedMessagesQuery(chat.id);
	const pinnedIds = useMemo(
		() => new Set(pinnedMessages.map((m) => m.messageId)),
		[pinnedMessages],
	);

	const rowRefs = useRef(new Map<string, HTMLDivElement>());
	const scrollRef = useRef<HTMLDivElement>(null);
	const { ref: viewRef, inView } = useInView({ rootMargin: "300px 0px" });
	const [flashId, setFlashId] = useState<string | null>(null);
	const [replyTarget, setReplyTarget] = useState<ReplySnippet | undefined>(
		undefined,
	);
	const [editTarget, setEditTarget] = useState<ChatMessage | undefined>(
		undefined,
	);

	const composerRef = useRef<ComposerHandle>(null);
	const canAttach =
		(permissions?.canSendMessages ?? true) &&
		(permissions?.canSendFiles ?? true) &&
		!editTarget;
	const drop = useFileDrop(canAttach, (files, problems) =>
		composerRef.current?.addFiles(files, problems),
	);

	// Whether the newest message is in sight, which it should then remain when
	// the panels above the input take some of the room.
	const atBottomRef = useRef(true);
	const feedHeightRef = useRef(0);
	useEffect(() => {
		const el = scrollRef.current;
		if (!el) return;
		const observer = new ResizeObserver(() => {
			feedHeightRef.current = el.clientHeight;
			if (atBottomRef.current) el.scrollTop = el.scrollHeight;
		});
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	const prevChatIdRef = useRef(chat.id);
	const lastMessageIdRef = useRef<string | undefined>(undefined);

	useLayoutEffect(() => {
		const el = scrollRef.current;
		if (!el) return;
		const newestId = sortedMessages.at(-1)?.id;
		const chatChanged = prevChatIdRef.current !== chat.id;
		const newestChanged = newestId !== lastMessageIdRef.current;
		if (chatChanged || newestChanged) {
			el.scrollTop = el.scrollHeight;
		}
		prevChatIdRef.current = chat.id;
		lastMessageIdRef.current = newestId;
	}, [chat.id, sortedMessages]);

	useEffect(() => {
		if (
			inView &&
			messagesQuery.hasNextPage &&
			!messagesQuery.isFetching
		) {
			// Never at the cost of a refetch, which brings missed messages.
			messagesQuery.fetchNextPage({ cancelRefetch: false });
		}
	}, [
		inView,
		messagesQuery.hasNextPage,
		messagesQuery.isFetching,
		messagesQuery.fetchNextPage,
	]);

	useEffect(() => {
		if (editTarget && !sortedMessages.some((m) => m.id === editTarget.id)) {
			setEditTarget(undefined);
		}
	}, [sortedMessages, editTarget]);

	useEffect(() => {
		if (
			replyTarget &&
			!sortedMessages.some((m) => m.id === replyTarget.messageId)
		) {
			setReplyTarget(undefined);
		}
	}, [sortedMessages, replyTarget]);

	const jumpToMessage = (id: string) => {
		const el = rowRefs.current.get(id);
		if (!el) return;
		el.scrollIntoView({ behavior: "smooth", block: "center" });
		setFlashId(id);
		window.setTimeout(
			() => setFlashId((cur) => (cur === id ? null : cur)),
			FLASH_MS,
		);
	};

	const handleReply = (message: ChatMessage) => {
		setEditTarget(undefined);
		setReplyTarget(snippetOf(message));
	};

	const handleEdit = (message: ChatMessage) => {
		setReplyTarget(undefined);
		setEditTarget(message);
	};

	const handlePinToggle = (message: ChatMessage) => {
		if (pinnedIds.has(message.id)) {
			unpin(message.id);
		} else {
			pin(message);
		}
	};

	const handleDelete = (id: string) => {
		if (replyTarget?.messageId === id) setReplyTarget(undefined);
		if (editTarget?.id === id) setEditTarget(undefined);
		deleteMessage(id);
	};

	return (
		<CurrentChatContext.Provider value={chat.id}>
			<div
				{...drop.handlers}
				className="relative flex-1 min-w-0 flex flex-col bg-(--bg-card) border border-(--border) rounded-xl"
			>
				{drop.isOver && (
					<div className="absolute inset-0 z-3 pointer-events-none rounded-xl border-2 border-dashed border-(--accent) bg-(--bg-card)/90 flex flex-col items-center justify-center gap-2 text-(--text-primary)">
						<Icon
							name="upload_file"
							className="text-5xl! text-(--accent)"
						/>
						Отпустите, чтобы прикрепить
					</div>
				)}
				<header className="flex items-center gap-3 px-4 outline outline-(--border) rounded-xl h-14 z-2">
					{<ChatAvatar chat={chat} />}
					<span className="text-(--text-primary) truncate">
						{getChatTitle(chat, users)}
					</span>
				</header>

				<PinnedBar
					pinnedMessages={pinnedMessages}
					chatId={chat.id}
					messages={messageById}
					onJump={jumpToMessage}
					onUnpin={unpin}
					canUnpin={permissions?.canPinMessages ?? false}
					isDirect={chat.kind === ChatKind.Direct}
				/>

				<div
					ref={scrollRef}
					onScroll={(e) => {
						const el = e.currentTarget;
						// Resized, which the observer is yet to handle.
						if (el.clientHeight !== feedHeightRef.current) return;
						atBottomRef.current =
							el.scrollHeight - el.scrollTop - el.clientHeight < 8;
					}}
					className="flex-1 min-h-0 overflow-y-scroll p-2"
				>
					<div className="flex flex-col justify-end min-h-full gap-1">
						{messagesQuery.hasNextPage && (
							<div ref={viewRef} className="h-1" />
						)}
						{sortedMessages.map((m) => {
							const row = {
								flash: flashId === m.id,
								isPinned: pinnedIds.has(m.id),
								permissions,
								onReply: handleReply,
								onPinToggle: handlePinToggle,
								registerRef: (el: HTMLDivElement | null) => {
									if (el) rowRefs.current.set(m.id, el);
									else rowRefs.current.delete(m.id);
								},
							};
							return m.event ? (
								<EventRow
									key={m.id}
									message={m}
									event={m.event}
									{...row}
								/>
							) : (
								<MessageRow
									key={m.id}
									message={m}
									onJump={jumpToMessage}
									onEdit={handleEdit}
									onDelete={handleDelete}
									onRetry={retry}
									onCancel={cancelFailed}
									{...row}
								/>
							);
						})}
					</div>
				</div>

				<Composer
					key={chat.id}
					ref={composerRef}
					chatId={chat.id}
					send={send}
					editMessage={edit}
					permissions={permissions}
					isDirect={chat.kind === ChatKind.Direct}
					replyTarget={replyTarget}
					editTarget={editTarget}
					onCancelReply={() => setReplyTarget(undefined)}
					onCancelEdit={() => setEditTarget(undefined)}
					onSent={() => setReplyTarget(undefined)}
				/>
			</div>
		</CurrentChatContext.Provider>
	);
}

function EventRow({
	message,
	event,
	permissions,
	flash,
	isPinned,
	onReply,
	onPinToggle,
	registerRef,
}: {
	message: ChatMessage;
	event: ChatEvent;
	permissions?: ChatPermissions;
	flash?: boolean;
	isPinned?: boolean;
	onReply: (message: ChatMessage) => void;
	onPinToggle: (message: ChatMessage) => void;
	registerRef?: (el: HTMLDivElement | null) => void;
}) {
	return (
		<div
			ref={registerRef}
			className={clsx(
				"group relative px-2 py-1 rounded-xl transition-colors text-center text-sm text-(--text-secondary) wrap-anywhere",
				flash
					? "bg-(--bg-elevated) ring-2 ring-(--accent)"
					: "hover:bg-(--bg-elevated)",
			)}
		>
			<MessageActions
				isPinned={isPinned}
				canReply={permissions?.canSendMessages ?? true}
				canPin={permissions?.canPinMessages ?? false}
				onReply={() => onReply(message)}
				onPinToggle={() => onPinToggle(message)}
			/>
			<EventText
				event={event}
				renderUser={(id) => (
					<AuthorName users={event.users ?? {}} id={id} />
				)}
			/>
			<span className="ml-2 text-xs text-(--text-muted) whitespace-nowrap">
				{formatMessageTime(message.createdAt)}
			</span>
			{isPinned && (
				<Icon name="push_pin" className="ml-2 text-sm! text-(--text-muted) align-middle" />
			)}
		</div>
	);
}

function MessageRow({
	message,
	permissions,
	flash,
	isPinned,
	onJump,
	onReply,
	onEdit,
	onPinToggle,
	onDelete,
	onRetry,
	onCancel,
	registerRef,
}: {
	message: ChatMessage;
	permissions?: ChatPermissions;
	flash?: boolean;
	isPinned?: boolean;
	onJump: (id: string) => void;
	onReply: (message: ChatMessage) => void;
	onEdit: (message: ChatMessage) => void;
	onPinToggle: (message: ChatMessage) => void;
	onDelete: (messageId: string) => void;
	onRetry: (message: ChatMessage) => void;
	onCancel: (messageId: string) => void;
	registerRef?: (el: HTMLDivElement | null) => void;
}) {
	const { users, currentUserId } = useChatData();
	const chatId = useCurrentChatId();
	const sender = users[message.senderId];
	const replyTo = message.replyTo?.deleted ? undefined : message.replyTo;

	const isOwn = message.senderId === currentUserId;
	const failed = !!message.failed;
	const pending = !!message.pending;

	const canReply = permissions?.canSendMessages ?? true;
	const canEdit = isOwn && !message.roll;
	const canPin = permissions?.canPinMessages ?? false;
	// One's own roll could be deleted for its result.
	const canDelete =
		(isOwn && !message.roll) || (permissions?.canDeleteMessages ?? false);

	// Draws attention to a mention once it comes into sight, each time the chat
	// is opened.
	const mentionsMe = !isOwn && isMentioned(message, currentUserId);
	const [mentionFlash, setMentionFlash] = useState(false);
	const { ref: mentionRef } = useInView({
		threshold: 0.1,
		triggerOnce: true,
		skip: !mentionsMe,
		onChange: (seen) => {
			if (!seen) return;
			setMentionFlash(true);
			window.setTimeout(() => setMentionFlash(false), FLASH_MS);
		},
	});

	return (
		<div
			ref={registerRef}
			className={clsx(
				"group relative flex gap-3 p-2 rounded-xl transition-colors",
				flash || mentionFlash
					? "bg-(--bg-elevated) ring-2 ring-(--accent)"
					: "bg-(--bg-card) hover:bg-(--bg-elevated)",
				pending && !message.failed && "opacity-30",
			)}
		>
			{mentionsMe && (
				<div
					ref={mentionRef}
					className="absolute inset-0 pointer-events-none"
				/>
			)}
			<MessageActions
				failed={failed}
				pending={pending}
				isPinned={isPinned}
				canReply={canReply}
				canEdit={canEdit}
				canPin={canPin}
				canDelete={canDelete}
				onReply={() => onReply(message)}
				onEdit={() => onEdit(message)}
				onPinToggle={() => onPinToggle(message)}
				onDelete={() => onDelete(message.id)}
				onRetry={() => onRetry(message)}
				onCancel={() => onCancel(message.id)}
			/>
			<div className="shrink-0">
				<AvatarImage
					src={sender?.avatarUrl}
					alt={sender?.username ?? "?"}
					size="md"
				/>
			</div>
			<div className="flex flex-col gap-1 flex-1 min-w-0">
				<p className="text-base flex items-baseline gap-2 flex-wrap">
					<AuthorName users={users} id={message.senderId} />
					<span className="text-(--text-muted) text-sm">
						{formatMessageTime(message.createdAt)}
					</span>
					{message.editedAt && (
						<span className="text-(--text-muted) text-sm">
							· изменено
						</span>
					)}
					{isPinned && (
						<Icon
							name="push_pin"
							className="text-sm! text-(--text-muted)"
						/>
					)}
					{message.failed && (
						<span className="text-(--error) text-sm">
							· не доставлено
						</span>
					)}
				</p>
				<ReplyPreview
					replyTo={replyTo}
					onJump={onJump}
					deleted={!!message.replyTo?.deleted}
				/>
				{message.body && <MessageText message={message} />}
				{message.roll && (
					<RollCard roll={message.roll} failed={failed} />
				)}
				<MessageAttachments
					chatId={chatId}
					attachments={message.attachments}
					pending={pending || failed}
				/>
			</div>
		</div>
	);
}

function ReplyPreview({
	replyTo,
	onJump,
	deleted,
}: {
	replyTo?: ReplySnippet;
	onJump?: (id: string) => void;
	deleted?: boolean;
}) {
	const chatId = useCurrentChatId();
	const replyToMessage = useMessage(chatId, replyTo?.messageId);

	if (deleted) {
		return (
			<div className="text-left text-base text-(--text-secondary) w-full border-l-2 border-(--border) hover:border-(--accent) pl-3 truncate cursor-pointer transition-colors hover:text-(--accent)">
				<span className="text-(--text-secondary)">
					Сообщение удалено
				</span>
			</div>
		);
	}
	if (!replyTo) return null;

	return (
		<button
			type="button"
			onClick={() => onJump?.(replyTo.messageId)}
			className="text-left text-base text-(--text-secondary) w-full border-l-2 border-(--border) hover:border-(--accent) pl-3 truncate cursor-pointer transition-colors hover:text-(--accent)"
		>
			<span className="font-bold flex flex-col gap-1">
				<SnippetAuthor snippet={replyTo} />
			</span>
			<span className="text-(--text-secondary)">
				<SnippetText
					snippet={replyToMessage ? snippetOf(replyToMessage) : replyTo}
				/>
			</span>
		</button>
	);
}

function MessageActions({
	failed = false,
	pending = false,
	isPinned,
	canReply,
	canEdit,
	canPin,
	canDelete,
	onReply,
	onEdit,
	onPinToggle,
	onDelete,
	onRetry,
	onCancel,
}: {
	failed?: boolean;
	pending?: boolean;
	isPinned?: boolean;
	canReply?: boolean;
	canEdit?: boolean;
	canPin?: boolean;
	canDelete?: boolean;
	onReply?: () => void;
	onEdit?: () => void;
	onPinToggle?: () => void;
	onDelete?: () => void;
	onRetry?: () => void;
	onCancel?: () => void;
}) {
	const [confirmingDelete, setConfirmingDelete] = useState(false);

	if (confirmingDelete) {
		return (
			<div className="absolute -top-3 right-3 flex items-center gap-1 rounded-lg border border-(--error) bg-(--bg-surface) px-1.5 py-0.5">
				<span className="text-xs text-(--error) whitespace-nowrap">
					Удалить?
				</span>
				<MessageAction
					icon="check"
					label="Подтвердить удаление"
					className="hover:text-(--error)!"
					action={() => {
						onDelete?.();
						setConfirmingDelete(false);
					}}
				/>
				<MessageAction
					icon="close"
					label="Отмена"
					action={() => setConfirmingDelete(false)}
				/>
			</div>
		);
	}

	return (
		<div className="absolute -top-3 right-3 flex items-center gap-0.5 rounded-lg border border-(--border) bg-(--bg-surface) px-1 py-0.5 opacity-0 pointer-events-none transition-opacity group-hover:opacity-100 group-hover:pointer-events-auto">
			{failed && (
				<MessageAction
					icon="refresh"
					label="Повторить"
					action={onRetry}
				/>
			)}
			{(pending || failed) && (
				<MessageAction
					icon="delete"
					label="Отменить"
					action={onCancel}
					className="hover:text-(--error)!"
				/>
			)}
			{!failed && !pending && (
				<>
					{canReply && (
						<MessageAction
							icon="reply"
							label="Ответить"
							action={onReply}
						/>
					)}
					{canEdit && (
						<MessageAction
							icon="edit"
							label="Изменить"
							action={onEdit}
						/>
					)}
					{canPin && (
						<MessageAction
							icon={isPinned ? "keep_off" : "push_pin"}
							label={isPinned ? "Открепить" : "Закрепить"}
							action={onPinToggle}
						/>
					)}
					{canDelete && (
						<MessageAction
							icon="delete"
							label="Удалить"
							action={() => setConfirmingDelete(true)}
							className="hover:text-(--error)!"
						/>
					)}
				</>
			)}
		</div>
	);
}

function MessageAction({
	icon,
	label,
	className,
	action,
}: {
	icon: string;
	label: string;
	className?: string;
	action?: () => void;
}) {
	return (
		<button
			type="button"
			aria-label={label}
			title={label}
			className={clsx(
				"text-(--text-muted) hover:text-(--text-primary) hover:bg-(--bg-elevated) transition-colors cursor-pointer flex items-center justify-center p-1 rounded-md",
				className,
			)}
			onClick={action}
		>
			<Icon name={icon} className="text-lg!" />
		</button>
	);
}

type ComposerButtonProps = {
	icon: string;
	label: string;
	onClick: () => void;
	className?: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>;

function ComposerButton({
	icon,
	label,
	onClick,
	className,
	...props
}: ComposerButtonProps) {
	return (
		<button
			type="button"
			className={clsx(
				"text-(--accent) hover:text-(--accent-hover) transition-colors cursor-pointer flex items-center justify-center disabled:opacity-40 disabled:cursor-default",
				className,
			)}
			aria-label={label}
			onClick={onClick}
			title={label}
			{...props}
		>
			<Icon name={icon} />
		</button>
	);
}

/** Keeps a textarea as tall as its text, up to its max-height. */
function useAutoHeight(
	ref: RefObject<HTMLTextAreaElement | null>,
	text: string,
) {
	useLayoutEffect(() => {
		const el = ref.current;
		if (!el) return;
		const fit = () => {
			el.style.height = "auto";
			el.style.height = `${el.scrollHeight}px`;
		};
		fit();
		// The text wraps anew when the width changes.
		let width = el.clientWidth;
		const observer = new ResizeObserver(() => {
			if (el.clientWidth === width) return;
			width = el.clientWidth;
			fit();
		});
		observer.observe(el);
		return () => observer.disconnect();
	}, [ref, text]);
}

type ComposerHandle = {
	addFiles: (files: File[], problems?: string[]) => void;
};

function Composer({
	ref,
	chatId,
	send,
	editMessage,
	permissions,
	isDirect,
	replyTarget,
	editTarget,
	onCancelReply,
	onCancelEdit,
	onSent,
}: {
	ref?: Ref<ComposerHandle>;
	chatId: string;
	send: (message: Omit<NewMessage, "clientNonce">) => void;
	editMessage: (messageId: string, body: string) => void;
	permissions?: ChatPermissions;
	isDirect: boolean;
	replyTarget?: ReplySnippet;
	editTarget?: ChatMessage;
	onCancelReply: () => void;
	onCancelEdit: () => void;
	onSent?: () => void;
}) {
	const { t } = useTranslation("dice");
	const [text, setText] = useState("");
	const { users, currentUserId } = useChatData();

	const [caret, setCaret] = useState(0);
	const [focused, setFocused] = useState(false);
	const [activeOption, setActiveOption] = useState(0);
	/** Where the @ is that the suggestions were closed for. */
	const [dismissedAt, setDismissedAt] = useState<number | null>(null);
	const suggestionsId = useId();

	const typed = mentionAtCaret(text, caret);
	const mention =
		focused && typed && typed.start !== dismissedAt ? typed : null;
	const { data: members = [] } = useChatMembersQuery(chatId, !!mention);
	const options = mention
		? mentionOptions(
				members
					.filter((m) => m.userId !== currentUserId)
					.flatMap((m) => users[m.userId] ?? []),
				mention.query,
				!isDirect,
			)
		: [];
	const active = Math.min(activeOption, options.length - 1);

	const caretAfterRef = useRef<number | null>(null);
	useLayoutEffect(() => {
		if (caretAfterRef.current === null) return;
		inputRef.current?.setSelectionRange(
			caretAfterRef.current,
			caretAfterRef.current,
		);
		caretAfterRef.current = null;
	}, [text]);

	const pickMention = ({ username }: MentionOption) => {
		if (!mention) return;
		const before = `${text.slice(0, mention.start)}@${username} `;
		caretAfterRef.current = before.length;
		setText(before + text.slice(caret).replace(/^ /, ""));
		setCaret(before.length);
		setActiveOption(0);
	};

	/** Whether the key was for the suggestions. */
	const handleSuggestionKey = (key: string) => {
		if (!mention || options.length === 0) return false;
		switch (key) {
			case "ArrowDown":
				setActiveOption((active + 1) % options.length);
				return true;
			case "ArrowUp":
				setActiveOption((active + options.length - 1) % options.length);
				return true;
			case "Enter":
			case "Tab":
				pickMention(options[active]);
				return true;
			case "Escape":
				setDismissedAt(mention.start);
				return true;
		}
		return false;
	};

	const files = useUploads(chatId);
	const inputRef = useRef<HTMLTextAreaElement>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);

	useAutoHeight(inputRef, text);

	const addFiles: ComposerHandle["addFiles"] = (added, problems) => {
		files.add(added, problems);
		inputRef.current?.focus();
	};
	useImperativeHandle(ref, () => ({ addFiles }));

	const canSend = permissions?.canSendMessages ?? true;
	const canSendFiles = permissions?.canSendFiles ?? true;
	const isEditing = !!editTarget;
	const hasFiles = isEditing
		? !!editTarget.attachments?.length
		: files.uploads.length > 0;
	// A new message is split when sent; an edited one can't be.
	const editTooLong = isEditing && isTooLong(text.trim());
	const canSubmit =
		(!!text.trim() || hasFiles) &&
		(isEditing || files.ready) &&
		!editTooLong;

	useEffect(() => {
		if (replyTarget) {
			inputRef.current?.focus();
		}
	}, [replyTarget]);

	useEffect(() => {
		if (editTarget) {
			setText(editableBody(editTarget));
			inputRef.current?.focus();
		} else {
			handleCancelEdit();
		}
	}, [editTarget]);

	const handleCancelEdit = () => {
		setText("");
		onCancelEdit();
	};

	const handleSend = () => {
		const trimmed = text.trim();
		if (!canSubmit) return;
		if (editTarget) {
			if (trimmed !== editableBody(editTarget)) {
				editMessage(editTarget.id, trimmed);
			}
			setText("");
			onCancelEdit();
			return;
		}
		sendSplit(trimmed, { attachments: files.take() });
		setText("");
		onSent?.();
	};

	/** The reply, files and roll go with the first of the messages. */
	const sendSplit = (
		body: string,
		extra: Pick<NewMessage, "attachments" | "formula">,
	) => {
		const [first = "", ...rest] = splitMessage(body);
		send({ body: first, replyTo: replyTarget, ...extra });
		rest.forEach((part) => send({ body: part }));
	};

	const [isRollOpen, setIsRollOpen] = useState(false);
	const [formula, setFormula] = useState("");
	const rollPanelId = useId();

	/** Files picked meanwhile stay for the next message. */
	const handleRoll = (formula: string) => {
		sendSplit(text.trim(), { formula });
		setText("");
		onSent?.();
	};

	if (!canSend) {
		return (
			<div className="rounded-xl outline outline-(--border) flex items-center justify-center px-3 h-14 z-2 text-(--text-muted) text-sm">
				{isDirect
					? "Собеседник больше не участвует в игре, переписку можно только читать"
					: "У вас нет прав для отправки сообщений в этом чате"}
			</div>
		);
	}

	return (
		<div className="relative flex flex-col">
			{isRollOpen && (
				<RollPanel
					id={rollPanelId}
					formula={formula}
					hidden={isEditing}
					onChange={setFormula}
					onRoll={handleRoll}
					onClose={() => {
						setIsRollOpen(false);
						inputRef.current?.focus();
					}}
				/>
			)}
			{editTarget ? (
				<div className="flex items-center gap-2 px-3 py-2 mb-1 ml-4 mr-2 rounded-md border border-(--border) bg-(--bg-elevated) relative before:absolute before:inset-y-0 before:-left-2 before:w-1 before:bg-(--accent) before:rounded-lg">
					<Icon
						name="edit"
						className="text-(--accent) text-lg! shrink-0"
					/>
					<div className="min-w-0 flex-1">
						<p className="text-base text-(--accent) font-bold">
							Редактирование сообщения
						</p>
						<p className="text-sm text-(--text-secondary) truncate">
							<SnippetText snippet={snippetOf(editTarget)} />
						</p>
					</div>
					<CloseButton
						onClose={handleCancelEdit}
						title="Отменить"
						aria-label="Отменить"
					/>
				</div>
			) : (
				replyTarget && (
					<div className="flex items-center gap-2 px-3 py-2 mb-1 ml-4 mr-2 rounded-md border border-(--border) bg-(--bg-elevated) relative before:absolute before:inset-y-0 before:-left-2 before:w-1  before:bg-(--accent) before:rounded-lg">
						<div className="min-w-0 flex-1">
							<p className="text-base text-(--accent) font-bold">
								<SnippetAuthor snippet={replyTarget} />
							</p>
							<p className="text-sm text-(--text-secondary) truncate">
								<SnippetText snippet={replyTarget} />
							</p>
						</div>
						<CloseButton
							onClose={onCancelReply}
							title="Отменить"
							aria-label="Отменить"
						/>
					</div>
				)
			)}
			{!isEditing && (
				<UploadTray
					uploads={files.uploads}
					rejected={files.rejected}
					onRemove={files.remove}
					onRetry={files.retry}
				/>
			)}
			{editTooLong && (
				<p className="px-3 pb-1 text-sm text-(--error)">
					Сообщение длиннее {MAX_MESSAGE_LENGTH} символов
				</p>
			)}
			<div className="relative rounded-xl outline outline-(--border) flex items-end gap-2 px-3 min-h-14 z-2">
				{options.length > 0 && (
					<MentionSuggestions
						id={suggestionsId}
						options={options}
						active={active}
						onHover={setActiveOption}
						onPick={pickMention}
					/>
				)}
				{canSendFiles && !isEditing && (
					<>
						<ComposerButton
							icon="attach_file"
							label="Прикрепить файлы"
							className="h-14"
							onClick={() => fileInputRef.current?.click()}
						/>
						<input
							ref={fileInputRef}
							type="file"
							multiple
							className="hidden"
							onChange={(e) => {
								addFiles([...(e.target.files ?? [])]);
								e.target.value = "";
							}}
						/>
					</>
				)}
				<textarea
					rows={1}
					value={text}
					onChange={(e) => {
						const { value } = e.target;
						const at = e.target.selectionStart ?? value.length;
						setText(value);
						setCaret(at);
						setActiveOption(0);
						if (mentionAtCaret(value, at)?.start !== dismissedAt)
							setDismissedAt(null);
					}}
					onSelect={(e) =>
						setCaret(e.currentTarget.selectionStart ?? 0)
					}
					onFocus={() => setFocused(true)}
					onBlur={() => setFocused(false)}
					autoComplete="off"
					role="combobox"
					aria-autocomplete="list"
					aria-expanded={options.length > 0}
					aria-controls={suggestionsId}
					aria-activedescendant={
						options[active] &&
						mentionOptionId(options[active].username)
					}
					onPaste={(e) => {
						const pasted = [...e.clipboardData.files];
						// Text copied from an editor may come with its picture.
						if (
							!pasted.length ||
							e.clipboardData.types.includes("text/plain")
						)
							return;
						e.preventDefault();
						if (canSendFiles && !isEditing) addFiles(pasted);
					}}
					onKeyDown={(e) => {
						if (!e.shiftKey && handleSuggestionKey(e.key)) {
							e.preventDefault();
							return;
						}
						// Shift+Enter breaks the line.
						if (
							e.key === "Enter" &&
							!e.shiftKey &&
							!e.nativeEvent.isComposing
						) {
							e.preventDefault();
							handleSend();
						}
						if (e.key === "Escape") {
							if (editTarget) {
								e.preventDefault();
								handleCancelEdit();
								requestAnimationFrame(() => {
									inputRef.current?.focus();
								});
							} else if (replyTarget) {
								e.preventDefault();
								onCancelReply?.();
								requestAnimationFrame(() => {
									inputRef.current?.focus();
								});
							}
						}
					}}
					placeholder={isEditing ? "Изменить сообщение" : "Сообщение"}
					className="flex-1 min-w-0 max-h-48 resize-none bg-transparent text-(--text-primary) placeholder:text-(--text-muted) focus:outline-none py-4 leading-6"
					ref={inputRef}
				/>
				{!isEditing && (
					<ComposerButton
						icon="casino"
						label={t("open")}
						className="h-14"
						onClick={() => setIsRollOpen(!isRollOpen)}
						aria-expanded={isRollOpen}
						aria-controls={isRollOpen ? rollPanelId : undefined}
					/>
				)}
				<ComposerButton
					icon={isEditing ? "check" : "send"}
					label={isEditing ? "Сохранить" : "Отправить"}
					className="h-14"
					onClick={handleSend}
					disabled={!canSubmit}
				/>
			</div>
		</div>
	);
}

function PinStack({ count }: { count: number }) {
	return (
		<div className="relative shrink-0 w-6 h-6 flex items-center justify-center text-(--accent)">
			<Icon name="push_pin" className="text-lg!" />
			{count > 1 && (
				<span className="absolute -top-1 -right-1 min-w-3.5 h-3.5 px-0.5 rounded-full bg-(--accent) text-(--bg-card) text-[10px] leading-3.5 text-center font-bold">
					{count}
				</span>
			)}
		</div>
	);
}

function PinnedBar({
	pinnedMessages,
	onJump,
	onUnpin,
	canUnpin,
	isDirect,
}: {
	pinnedMessages: PinnedMessage[];
	chatId: string;
	messages: Record<string, ChatMessage>;
	onJump: (id: string) => void;
	onUnpin: (messageId: string) => void;
	canUnpin: boolean;
	isDirect: boolean;
}) {
	const [index, setIndex] = useState(0);
	const [panelOpen, setPanelOpen] = useState(false);

	const chatId = useCurrentChatId();
	const ids = useMemo(
		() => pinnedMessages.map((p) => p.messageId),
		[pinnedMessages],
	);
	const resolved = useResolveMessages(chatId, ids);

	useEffect(() => {
		if (index >= pinnedMessages.length) setIndex(0);
	}, [pinnedMessages.length, index]);

	if (!pinnedMessages.length) return null;
	const currentId = (pinnedMessages[index] ?? pinnedMessages[0]).messageId;
	const currentMsg = resolved[index]?.data;

	const handleBarClick = () => {
		onJump(currentId);
		setIndex((i) => (i + 1) % pinnedMessages.length);
	};

	return (
		<div className="flex items-center gap-2 px-3 py-2 mt-1 ml-4 mr-2 border border-(--border) shrink-0 rounded-md bg-(--bg-elevated) relative before:absolute before:inset-y-0 before:-left-2 before:w-1  before:bg-(--accent) before:rounded-lg">
			<button
				type="button"
				onClick={handleBarClick}
				className="flex items-center gap-2 flex-1 min-w-0 text-left cursor-pointer"
			>
				<PinStack count={pinnedMessages.length} />
				<div className="min-w-0 flex-1">
					<p className="text-xs text-(--accent) font-bold">
						Закреплённое сообщение
						{pinnedMessages.length > 1 &&
							` ${index + 1}/${pinnedMessages.length}`}
					</p>
					<p className="text-sm text-(--text-secondary) truncate">
						{currentMsg ? (
							<>
								<SenderPrefix
									message={currentMsg}
									isDirect={isDirect}
								/>
								<SnippetText snippet={snippetOf(currentMsg)} />
							</>
						) : (
							"…"
						)}
					</p>
				</div>
			</button>

			{pinnedMessages.length > 1 && (
				<button
					type="button"
					onMouseDown={(e) => e.stopPropagation()}
					onClick={(e) => {
						e.stopPropagation();
						setPanelOpen((o) => !o);
					}}
					aria-label="Все закреплённые сообщения"
					className="text-(--text-muted) flex justify-center items-center hover:text-(--text-primary) transition-colors cursor-pointer p-1 rounded-md hover:bg-(--bg-elevated) shrink-0"
				>
					<Icon name="format_list_bulleted" />
				</button>
			)}
			{pinnedMessages.length === 1 && canUnpin && (
				<CloseButton
					onClose={() => onUnpin(pinnedMessages[0].messageId)}
					aria-label="Открепить"
					title="Открепить"
				/>
			)}

			{panelOpen && (
				<PinnedListPanel
					pins={pinnedMessages}
					canUnpin={canUnpin}
					onSelect={(id) => {
						onJump(id);
						setPanelOpen(false);
					}}
					onUnpin={onUnpin}
					onClose={() => setPanelOpen(false)}
				/>
			)}
		</div>
	);
}

function PinnedListPanel({
	pins,
	canUnpin,
	onSelect,
	onUnpin,
	onClose,
}: {
	pins: PinnedMessage[];
	canUnpin: boolean;
	onSelect: (id: string) => void;
	onUnpin: (id: string) => void;
	onClose: () => void;
}) {
	const { users } = useChatData();
	const panelRef = useRef<HTMLDivElement>(null);

	const chatId = useCurrentChatId();
	const ids = useMemo(() => pins.map((p) => p.messageId), [pins]);
	const resolved = useResolveMessages(chatId, ids);

	useEffect(() => {
		const handler = (e: MouseEvent) => {
			if (
				panelRef.current &&
				!panelRef.current.contains(e.target as Node)
			) {
				onClose();
			}
		};
		document.addEventListener("mousedown", handler);
		return () => document.removeEventListener("mousedown", handler);
	}, [onClose]);

	return (
		<div
			ref={panelRef}
			className="absolute top-full right-4 mt-1 w-80 max-h-96 overflow-y-auto rounded-xl border border-(--border) bg-(--bg-surface) shadow-lg z-10 flex flex-col gap-0.5 p-1"
		>
			{pins.map((p, i) => {
				const m = resolved[i]?.data;
				if (!m) {
					return (
						<div
							key={p.messageId}
							className="p-2 rounded-lg animate-pulse h-14"
						/>
					);
				}
				return (
					<div
						key={m.id}
						className="group flex items-center gap-2 p-2 rounded-lg hover:bg-(--bg-elevated)"
					>
						<button
							type="button"
							onClick={() => onSelect(m.id)}
							className="min-w-0 flex-1 text-left cursor-pointer flex items-center gap-3  rounded-xl transition-colors"
						>
							{!m.event && (
								<div className="shrink-0">
									<AvatarImage
										src={users[m.senderId]?.avatarUrl}
										alt={users[m.senderId]?.username ?? "?"}
										size="md"
									/>
								</div>
							)}
							<div className="flex flex-col gap-1 flex-1 min-w-0">
								<p className="text-base flex items-baseline gap-2 flex-wrap">
									{m.event ? (
										<span className="text-(--text-secondary) font-bold">
											<SnippetAuthor snippet={snippetOf(m)} />
										</span>
									) : (
										<AuthorName
											users={users}
											id={m.senderId}
										/>
									)}
									<span className="text-(--text-muted) text-sm">
										{formatMessageTime(m.createdAt)}
									</span>
									{m.editedAt && (
										<span className="text-(--text-muted) text-sm">
											· изменено
										</span>
									)}
								</p>
								{m.replyTo && (
									<ReplyPreview
										replyTo={m.replyTo}
										onJump={onSelect}
										deleted={m.replyTo.deleted}
									/>
								)}
								<p className="text-(--text-primary) wrap-break-word text-base">
									<SnippetText snippet={snippetOf(m)} />
								</p>
							</div>
						</button>
						{canUnpin && (
							<CloseButton
								onClose={() => onUnpin(m.id)}
								aria-label="Открепить"
								title="Открепить"
							/>
						)}
					</div>
				);
			})}
		</div>
	);
}
