import { useState } from "react";
import { useTranslation } from "react-i18next";
import clsx from "clsx";
import Icon from "../../../../components/ui/Icon";
import type { MessageRoll, RollTerm } from "../../../../types/chat";

/** How many dice are shown before the rest is asked for. */
const MAX_SHOWN = 20;

type Token = { text: string; sides?: number; dropped?: boolean };

function rollTokens(terms: RollTerm[]): Token[] {
	return terms.flatMap(({ negative, sides, dice, constant = 0 }, i) => {
		const sign = negative ? "−" : i > 0 ? "+" : "";
		const values: Token[] = dice?.map((d) => ({
			text: String(d.value),
			sides,
			dropped: d.dropped,
		})) ?? [{ text: String(constant) }];
		const grouped = negative && values.length > 1;
		return [
			{ text: sign + (grouped ? "(" : "") },
			...values.flatMap((v, j) => (j > 0 ? [{ text: "+" }, v] : [v])),
			{ text: grouped ? ")" : "" },
		].filter((token) => token.text);
	});
}

export default function RollCard({
	roll,
	failed,
}: {
	roll: MessageRoll;
	failed: boolean;
}) {
	const { t } = useTranslation("dice");
	const [expanded, setExpanded] = useState(false);

	const tokens = rollTokens(roll.terms ?? []);
	const dice = tokens.flatMap((token, i) => (token.sides ? [i] : []));
	const hiddenCount = dice.length - MAX_SHOWN;
	const shown =
		hiddenCount > 0 && !expanded
			? tokens.slice(0, dice[MAX_SHOWN - 1] + 1)
			: tokens;

	return (
		<div className="w-fit max-w-full flex items-stretch gap-4 px-4 py-3 rounded-xl border border-(--border) bg-(--bg-surface)">
			<div className="shrink-0 flex items-center justify-center min-w-8 text-4xl font-display text-(--text-primary)">
				{roll.total ?? (
					<Icon name="casino" className="text-(--text-muted)" />
				)}
			</div>
			<div className="shrink-0 w-px bg-(--border)" />
			<div className="min-w-0 flex flex-col justify-center gap-1 text-(--text-secondary)">
				{roll.terms ? (
					<p className="font-bold wrap-anywhere">
						{shown.map((token, i) => (
							<RollToken key={i} token={token} />
						))}
						{hiddenCount > 0 && (
							<button
								type="button"
								onClick={() => setExpanded(!expanded)}
								className="ml-2 font-normal text-sm text-(--accent) hover:text-(--accent-hover) cursor-pointer"
							>
								{expanded
									? t("less")
									: t("more", { count: hiddenCount })}
							</button>
						)}
					</p>
				) : (
					!failed && <p>{t("rolling")}</p>
				)}
				<p className="wrap-anywhere">{roll.formula}</p>
			</div>
		</div>
	);
}

function RollToken({ token: { text, sides, dropped } }: { token: Token }) {
	const { t } = useTranslation("dice");
	if (!sides) return text;
	const die = `d${sides}`;
	return (
		<span
			title={dropped ? t("dropped", { die }) : die}
			className={clsx(
				dropped
					? "line-through font-normal text-(--text-secondary)"
					: text === String(sides)
						? "text-(--success)"
						: text === "1"
							? "text-(--error)"
							: "text-(--text-primary)",
			)}
		>
			{text}
		</span>
	);
}
