import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import type { ChatEvent } from "../../../../types/chat";

// Stand for the people in a translated text until they are put in.
const ACTOR = "\uE000";
const USERS = "\uE001";

function eventText(event: ChatEvent, t: TFunction<"chatEvents">, lang: string) {
	const date = (iso?: string) => {
		if (!iso) return "";
		const d = new Date(iso);
		const day = d.toLocaleDateString(lang, { day: "numeric", month: "long" });
		const time = d.toLocaleTimeString(lang, {
			hour: "2-digit",
			minute: "2-digit",
		});
		return `${day}, ${time}`;
	};

	let key: string = event.type;
	if (event.type === "session_rescheduled" && !event.from)
		key = "session_scheduled";
	if (event.type === "session_relocated") key += `_${event.format}`;

	return t(key as "title", {
		context: event.sessionTitle ? "named" : undefined,
		session: event.sessionTitle,
		from: date(event.from),
		to: date(event.to),
		address: event.address,
		actor: ACTOR,
		users: USERS,
	});
}

/** What an event tells, in the reader's language. */
export default function EventText({
	event,
	renderUser,
}: {
	event: ChatEvent;
	/** Plain names if not set. */
	renderUser?: (id: string) => ReactNode;
}) {
	const { t, i18n } = useTranslation("chatEvents");

	const user = (id: string) =>
		renderUser?.(id) ??
		event.users?.[id]?.displayName ??
		t("unknownUser");

	return eventText(event, t, i18n.language)
		.split(/([\uE000\uE001])/)
		.map((part, i) => {
			if (part === ACTOR)
				return <Fragment key={i}>{user(event.actorId ?? "")}</Fragment>;
			if (part === USERS)
				return event.userIds?.map((id, j) => (
					<Fragment key={`${i}-${id}`}>
						{j > 0 && ", "}
						{user(id)}
					</Fragment>
				));
			return part;
		});
}
