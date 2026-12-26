import i18n from "../../../../i18n";
import { fieldText, type Problem } from "../../../../i18n/errorText";

// The same limits as in internal/dice of session-service.
const MAX_DICE = 100;
const MAX_TERMS = 20;
const MIN_SIDES = 2;
const MAX_SIDES = 1000;
const MAX_CONSTANT = 100_000;

const FORMULA = /^\s*[+-]?\s*[^\s+-]+(\s*[+-]\s*[^\s+-]+)*\s*$/;
const TERM =
	/^(?:(\d{1,9})|(\d{0,9})d(\d{1,9}|%)(?:k[hl](\d{0,9}))?)$/;

/** The formula as the server reads it: with a d for the die, which the user may
 * also write as the letter of their language, and with plain minuses. */
export function normalizeFormula(text: string) {
	const letter = i18n.t("letter", { ns: "dice" }).toLowerCase();
	return text
		.trim()
		.toLowerCase()
		.replaceAll(letter, "d")
		.replace(/[−–—]/g, "-");
}

/** What is wrong with a normalized formula, if anything. */
export function formulaProblem(formula: string): Problem | null {
	if (!formula) return { code: "required" };
	if (!FORMULA.test(formula)) return { code: "invalid_format" };

	const terms = formula.match(/[^\s+-]+/g) ?? [];
	let dice = 0;
	for (const term of terms) {
		const match = TERM.exec(term);
		if (!match) return { code: "invalid_format" };
		const [, constant, count, sides, kept] = match;
		if (constant) {
			if (Number(constant) > MAX_CONSTANT)
				return {
					code: "constant_too_big",
					params: { max: MAX_CONSTANT },
				};
			continue;
		}
		const n = Number(count || 1);
		if (n === 0) return { code: "no_dice" };
		if (
			sides !== "%" &&
			(Number(sides) < MIN_SIDES || Number(sides) > MAX_SIDES)
		)
			return {
				code: "bad_sides",
				params: { min: MIN_SIDES, max: MAX_SIDES },
			};
		if (kept !== undefined && (kept === "0" || Number(kept || 1) > n))
			return { code: "bad_keep" };
		dice += n;
	}
	if (dice === 0) return { code: "no_dice" };
	if (dice > MAX_DICE)
		return { code: "too_many_dice", params: { max: MAX_DICE } };
	if (terms.length > MAX_TERMS)
		return { code: "too_many_terms", params: { max: MAX_TERMS } };
	return null;
}

export const formulaProblemText = ({ code, params }: Problem) =>
	fieldText("formula", code, params);

/** Adds one more die to what is typed: to the dice of its kind, if the formula
 * already adds some, or else at the end. */
export function addDie(text: string, sides: string) {
	const letter = i18n.t("letter", { ns: "dice" });
	const same = new RegExp(
		`(^|\\+)(\\s*)(\\d*)([d${letter}])(${sides === "%" ? "%|100" : sides})(?=\\s*(?:[+−–—-]|$))`,
		"i",
	);
	if (same.test(text))
		return text.replace(
			same,
			(_, sign, space, count, d, kind) =>
				`${sign}${space}${Number(count || 1) + 1}${d}${kind}`,
		);
	const joint = !text.trim() || /[+−–—-]\s*$/.test(text) ? "" : "+";
	return `${text.trimEnd()}${joint}d${sides}`;
}
