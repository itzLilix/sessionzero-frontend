import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import clsx from "clsx";
import Button from "../../../../components/ui/Button";
import CloseButton from "../../../../components/ui/CloseButton";
import Icon from "../../../../components/ui/Icon";
import {
	addDie,
	formulaProblem,
	formulaProblemText,
	normalizeFormula,
} from "./dice";

const DICE = ["4", "6", "8", "10", "12", "20", "%"];

/** Where a dice formula is put together. It stays open, and the text in the
 * message input becomes the caption of the roll. */
export default function RollPanel({
	id,
	formula,
	hidden,
	onChange,
	onRoll,
	onClose,
}: {
	id: string;
	formula: string;
	hidden: boolean;
	onChange: (formula: string) => void;
	/** Gets the normalized formula. */
	onRoll: (formula: string) => void;
	onClose: () => void;
}) {
	const { t } = useTranslation("dice");
	const inputRef = useRef<HTMLInputElement>(null);
	useEffect(() => inputRef.current?.focus(), []);

	// A formula being typed is malformed most of the time, so that is only
	// pointed out once it seems finished.
	const [finished, setFinished] = useState(false);
	const normalized = normalizeFormula(formula);
	const problem = formulaProblem(normalized);
	const shownProblem =
		problem &&
		problem.code !== "required" &&
		(finished || problem.code !== "invalid_format")
			? formulaProblemText(problem)
			: null;

	const change = (value: string) => {
		setFinished(false);
		onChange(value);
	};

	return (
		<div
			id={id}
			role="group"
			aria-label={t("open")}
			className={clsx(
				"absolute bottom-full right-2 mb-2 z-1 w-[calc(50%-0.75rem)] min-w-72 max-w-[calc(100%-1rem)] flex-col gap-3 p-3 rounded-xl border border-(--border) bg-(--bg-surface) shadow-lg",
				hidden ? "hidden" : "flex",
			)}
		>
			<div className="flex items-center gap-3">
				<div className="flex-1 min-w-0 flex items-center gap-1 pl-3 pr-2 rounded-xl border border-(--border) focus-within:border-(--accent) transition-colors">
					<input
						ref={inputRef}
						value={formula}
						onChange={(e) => change(e.target.value)}
						onBlur={() => setFinished(true)}
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								if (problem) setFinished(true);
								else onRoll(normalized);
							}
							if (e.key === "Escape") {
								e.preventDefault();
								onClose();
							}
						}}
						placeholder={t("formula")}
						aria-label={t("formula")}
						aria-invalid={!!shownProblem}
						autoComplete="off"
						spellCheck={false}
						className="flex-1 min-w-0 bg-transparent py-2 text-(--text-primary) placeholder:text-(--text-muted) focus:outline-none"
					/>
					{formula && (
						<CloseButton
							className="[&>span]:text-xl!"
							onClose={() => {
								change("");
								inputRef.current?.focus();
							}}
							title={t("clear")}
							aria-label={t("clear")}
						/>
					)}
					<FormulaHelp />
				</div>
				<Button
					variant="primary"
					className="px-3!"
					disabled={!!problem}
					onClick={() => onRoll(normalized)}
				>
					{t("roll")}
				</Button>
			</div>
			{shownProblem && (
				<p role="alert" className="text-sm text-(--error)">
					{shownProblem}
				</p>
			)}
			<div className="flex gap-1.5">
				{DICE.map((sides) => (
					<Button
						key={sides}
						className="flex-1 min-w-0 px-0! text-sm"
						aria-label={t("addDie", { die: `d${sides}` })}
						// Keeps the focus where it is.
						onMouseDown={(e) => e.preventDefault()}
						onClick={() => change(addDie(formula, sides))}
					>
						d{sides}
					</Button>
				))}
			</div>
		</div>
	);
}

const EXAMPLES = [
	["2d6+3", "sum"],
	["d%", "percent"],
	["2d20kh1", "highest"],
	["2d20kl1", "lowest"],
	["4d6kh3", "best"],
] as const;

function FormulaHelp() {
	const { t } = useTranslation("dice");
	return (
		<span className="group/help relative inline-flex">
			<button
				type="button"
				aria-label={t("help.label")}
				className="flex text-(--text-muted) hover:text-(--text-primary) focus-visible:text-(--text-primary) focus:outline-none transition-colors cursor-help"
			>
				<Icon name="help" className="text-xl!" />
			</button>
			<div
				role="tooltip"
				className="absolute bottom-full right-0 mb-3 w-max max-w-80 hidden group-hover/help:block group-focus-within/help:block pointer-events-none rounded-lg border border-(--border) bg-(--bg-base) px-3 py-2 text-sm text-(--text-secondary) shadow-lg"
			>
				<dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
					{EXAMPLES.map(([example, key]) => (
						<div key={key} className="contents">
							<dt className="font-bold text-(--text-primary)">
								{example}
							</dt>
							<dd>{t(`help.${key}`)}</dd>
						</div>
					))}
				</dl>
				<p className="mt-2">{t("help.letter")}</p>
				<p className="mt-2">{t("help.caption")}</p>
			</div>
		</span>
	);
}
