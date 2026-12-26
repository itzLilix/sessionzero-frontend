import type { IUserBrief } from "../../../../types/userCard";
import type { ChatMessage } from "../../../../types/chat";

/** Mentions the whole chat; nobody can take it as a username. */
export const EVERYONE = "all";

/** The @ being typed right before the caret, with what follows it so far. Names
 * are matched too, so any letters go, not only those of usernames. */
export function mentionAtCaret(text: string, caret: number) {
	const match = /(?:^|[^\p{L}\p{N}_.\-@/<])@([\p{L}\p{N}_.-]*)$/u.exec(
		text.slice(0, caret),
	);
	return match && { start: caret - match[1].length - 1, query: match[1] };
}

export type MentionOption = { username: string; user?: IUserBrief };

export const mentionOptionId = (username: string) => `mention-${username}`;

/** Whom to suggest: people first, then everyone. */
export function mentionOptions(
	people: IUserBrief[],
	query: string,
	withEveryone: boolean,
): MentionOption[] {
	const q = query.toLowerCase();
	const rank = ({ username, displayName }: IUserBrief) => {
		const name = displayName.toLowerCase();
		if (username.toLowerCase().startsWith(q) || name.startsWith(q))
			return 0;
		return username.toLowerCase().includes(q) || name.includes(q) ? 1 : 2;
	};
	const options: MentionOption[] = people
		.filter((user) => rank(user) < 2)
		.sort((a, b) => rank(a) - rank(b))
		.map((user) => ({ username: user.username, user }));
	if (withEveryone && (EVERYONE.startsWith(q) || "все участники".startsWith(q)))
		options.push({ username: EVERYONE });
	return options;
}

export const isMentioned = (message: ChatMessage, userId?: string) =>
	message.body.includes(`<@${EVERYONE}>`) ||
	(!!userId && message.body.includes(`<@${userId}>`));
