import { SessionAvailability, SessionFormat } from "../../../types/session";
import { fieldText } from "../../../i18n/errorText";
import type { ISystem } from "../../../types/userCard";
import { combineDateTime } from "../../../utils/dateFormats";

export interface SessionFormValues {
	campaignId: string | null;
	title: string;
	description: string;
	image: File | null;
	system: ISystem | null;
	format: SessionFormat;
	location: string;
	scheduledAt: string;
	startTime: string;
	durationHours: number;
	maxSeats: number;
	price: string;
	isFree: boolean;
	availability: SessionAvailability;
}

export const sessionFormDefaults: SessionFormValues = {
	campaignId: null,
	title: "",
	description: "",
	image: null,
	system: null,
	format: SessionFormat.Offline,
	location: "",
	scheduledAt: "",
	startTime: "",
	durationHours: 4,
	maxSeats: 4,
	price: "",
	isFree: false,
	availability: SessionAvailability.Open,
};

/** What a draft may lack but a published session must have. Mirrors
 * validatePublishable on the backend. */
export function publishErrors(values: SessionFormValues) {
	const errors: { field: "location" | "scheduledAt"; message: string }[] = [];
	const add = (field: "location" | "scheduledAt", code: string) =>
		errors.push({ field, message: fieldText(field, code) });

	if (values.format === SessionFormat.Offline && !values.location.trim())
		add("location", "required");

	const start = combineDateTime(values.scheduledAt, values.startTime);
	if (!start) add("scheduledAt", "required");
	else if (new Date(start) <= new Date()) add("scheduledAt", "past");
	return errors;
}

/** Which input shows a field the server rejected. */
export function sessionFormField(
	field: string,
): keyof SessionFormValues | undefined {
	if (field === "systemId") return "system";
	const shown = [
		"title",
		"description",
		"maxSeats",
		"price",
		"durationHours",
		"scheduledAt",
		"location",
	] as const;
	return shown.find((name) => name === field);
}
