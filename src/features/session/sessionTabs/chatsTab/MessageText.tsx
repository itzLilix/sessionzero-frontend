import { Link } from "react-router-dom";
import { splitMentions, type ChatMessage } from "../../../../types/chat";

const mentionClass = "text-base text-(--accent) font-bold";

/** The text of a message with its mentions as links to the profiles. */
export default function MessageText({ message }: { message: ChatMessage }) {
	return (
		<p className="text-(--text-primary) whitespace-pre-wrap wrap-break-word text-base">
			{splitMentions(message).map((part, i) =>
				part.username ? (
					<Link
						key={i}
						to={"/users/" + part.username}
						className={mentionClass + " cursor-pointer hover:underline"}
					>
						{part.text}
					</Link>
				) : part.ref ? (
					<span key={i} className={mentionClass}>
						{part.text}
					</span>
				) : (
					part.text
				),
			)}
		</p>
	);
}
