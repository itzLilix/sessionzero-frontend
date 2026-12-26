import { useEffect, useRef } from "react";
import clsx from "clsx";
import AvatarImage from "../../../../components/ui/AvatarImage";
import Icon from "../../../../components/ui/Icon";
import { mentionOptionId, type MentionOption } from "./mentions";

/** The list above the input; the input keeps the focus and handles the keys. */
export default function MentionSuggestions({
	id,
	options,
	active,
	onHover,
	onPick,
}: {
	id: string;
	options: MentionOption[];
	active: number;
	onHover: (index: number) => void;
	onPick: (option: MentionOption) => void;
}) {
	const activeRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		activeRef.current?.scrollIntoView({ block: "nearest" });
	}, [active]);

	return (
		<div
			id={id}
			role="listbox"
			aria-label="Кого упомянуть"
			className="absolute bottom-full left-2 mb-2 min-w-60 w-[calc(50%-0.75rem)] max-w-[calc(100%-1rem)] max-h-64 overflow-y-auto rounded-xl border border-(--border) bg-(--bg-surface) shadow-lg z-10 flex flex-col p-1"
		>
			{options.map((option, i) => (
				<div
					key={option.username}
					id={mentionOptionId(option.username)}
					ref={i === active ? activeRef : undefined}
					role="option"
					aria-selected={i === active}
					onMouseMove={() => i !== active && onHover(i)}
					onMouseDown={(e) => {
						e.preventDefault(); // keeps the focus in the input
						onPick(option);
					}}
					className={clsx(
						"flex items-center gap-3 p-2 rounded-lg cursor-pointer shrink-0",
						i === active && "bg-(--bg-elevated)",
					)}
				>
					{option.user ? (
						<AvatarImage
							src={option.user.avatarUrl}
							alt={option.username}
							size="sm"
						/>
					) : (
						<Icon name="groups" className="text-(--accent)" />
					)}
					<span className="truncate text-(--text-primary)">
						{option.user?.displayName ?? "Все участники"}
					</span>
					<span className="truncate text-sm text-(--text-muted)">
						@{option.username}
					</span>
				</div>
			))}
		</div>
	);
}
