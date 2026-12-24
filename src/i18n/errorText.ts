import i18n from ".";

export type Problem = {
	code: string;
	params?: Record<string, number | string>;
};

/** A rejected field, as the services report it. */
export type FieldProblem = Problem & { field: string };

/** The text for one field's problem. The server and the forms share the codes. */
export function fieldText(field: string, code: string, params: Problem["params"] = {}) {
	// "links.2.url" shares its texts with "links.url".
	const group = field.replace(/\.\d+/g, "");
	// count picks the plural form.
	const count = params.count ?? params.min ?? params.max;
	return i18n.t(
		[`fields.${group}.${code}`, `fields.default.${code}`, "codes.INVALID_DATA"],
		{ ...params, count },
	);
}

/** fieldText prefixed with the field's name, for messages away from the field. */
export function labeledFieldText({ field, code, params }: FieldProblem) {
	const label = i18n.t(`labels.${field.split(".")[0]}`, { defaultValue: "" });
	const text = fieldText(field, code, params);
	return label ? `${label}: ${text}` : text;
}
