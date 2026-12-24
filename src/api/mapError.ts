import { isAxiosError } from "axios";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import i18n from "../i18n";
import {
	fieldText,
	labeledFieldText,
	type FieldProblem,
} from "../i18n/errorText";
import { ApiError, AppError } from "../types/errors";

type ErrorBody = { code?: string; fields?: FieldProblem[] };

/** Turns any failure into an error with a translated message. */
export function mapError(error: unknown): AppError {
	if (!isAxiosError(error)) return new AppError(i18n.t("client.unknown"));
	if (!error.response) return new ApiError(i18n.t("client.network"));

	const { status, data } = error.response;
	const { code, fields = [] } = (data ?? {}) as ErrorBody;
	// A proxy answering for a service that is down sends no code at all.
	const fallback =
		status >= 500 ? "codes.INTERNAL_ERROR" : "client.unknown";
	const message = fields.length
		? fields.map(labeledFieldText).join(". ")
		: i18n.t([`codes.${code}`, fallback]);
	return new ApiError(message, status, code, fields);
}

export const errorText = (error: unknown) => mapError(error).message;

/**
 * Puts the server's field problems under the form's inputs. toFormField names
 * the input showing a server field, or nothing if the form has none. Returns
 * whether every problem found a place; if not, show errorText as well.
 */
export function applyFieldErrors<T extends FieldValues>(
	error: unknown,
	setError: UseFormSetError<T>,
	toFormField: (field: string) => Path<T> | undefined,
): boolean {
	const mapped = mapError(error);
	if (!(mapped instanceof ApiError) || mapped.fields.length === 0)
		return false;

	const placed = new Map<Path<T>, string[]>();
	let all = true;
	for (const { field, code, params } of mapped.fields) {
		const target = toFormField(field);
		if (!target) {
			all = false;
			continue;
		}
		placed.set(target, [
			...(placed.get(target) ?? []),
			fieldText(field, code, params),
		]);
	}
	let shouldFocus = true;
	for (const [target, messages] of placed) {
		setError(
			target,
			{ type: "server", message: messages.join(". ") },
			{ shouldFocus },
		);
		shouldFocus = false;
	}
	return all;
}
