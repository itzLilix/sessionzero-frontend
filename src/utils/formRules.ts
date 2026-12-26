import { detectPlatform } from "../features/socials/platforms";
import type { Socials } from "../features/socials/types";
import { fieldText, type Problem } from "../i18n/errorText";
import { normalizeUrl } from "./url";

// Mirrors the limits in both services' validation.go.
export const LIMITS = {
	username: { min: 2, max: 32 },
	displayName: { max: 100 },
	bio: { max: 500 },
	password: { min: 8, max: 72 },
	sessionTitle: { min: 3, max: 100 },
	campaignTitle: { max: 100 },
	description: { max: 2000 },
	briefDescription: { max: 1000 },
	address: { max: 400 },
	chatTitle: { max: 100 },
	seats: { min: 1, max: 50 },
	duration: { max: 24 },
	links: { max: 10 },
	attachments: { count: 10, megabytes: 100 },
	upload: { megabytes: 5, extensions: [".jpg", ".jpeg", ".png", ".webp", ".gif"] },
};

/** The code (of the "file" field) the server would reject this image with. Like
 * the server, judges the type by the extension. */
export function imageProblem(file: File, maxMB = LIMITS.upload.megabytes) {
	const name = file.name.toLowerCase();
	if (!LIMITS.upload.extensions.some((ext) => name.endsWith(ext)))
		return "unsupported";
	if (file.size > maxMB * 1024 * 1024)
		return "too_large";
}

const PASSWORD_SPECIALS = "!@#$%.,/\\*+-()[]{}";

const problem = (code: string, params?: Problem["params"]): Problem => ({
	code,
	params,
});

/** Length in characters, as the server counts it. */
function lengthProblem(value: string, min: number, max: number) {
	const length = [...value].length;
	if (length === 0 && min > 0) return problem("required");
	if (length < min) return problem("too_short", { min });
	if (length > max) return problem("too_long", { max });
}

// Rules are validate functions, so their texts follow the current language.
function rule<TValue>(
	field: string,
	check: (value: TValue) => Problem | undefined,
) {
	return {
		validate: (value: TValue) => {
			const found = check(value);
			return found ? fieldText(field, found.code, found.params) : true;
		},
	};
}

export const emailRules = rule("email", (value: string) => {
	if (!value) return problem("required");
	if (!/^\S+@\S+\.\S+$/.test(value)) return problem("invalid_format");
});

export const usernameRules = rule("username", (value: string) => {
	if (value && !/^[A-Za-z0-9_.-]+$/.test(value))
		return problem("invalid_characters");
	if (["me", "all"].includes(value.toLowerCase())) return problem("reserved");
	const { min, max } = LIMITS.username;
	return lengthProblem(value, min, max);
});

export const displayNameRules = rule("displayName", (value: string) =>
	lengthProblem(value, 1, LIMITS.displayName.max),
);

/** At sign-up an empty display name is filled with the username. */
export const optionalDisplayNameRules = rule("displayName", (value: string) =>
	lengthProblem(value, 0, LIMITS.displayName.max),
);

export const bioRules = rule("bio", (value: string) =>
	lengthProblem(value, 0, LIMITS.bio.max),
);

// Mirrors validatePassword in the profile service. label is a key under
// "password" in the locale, problem the code when unmet.
export const PASSWORD_CHECKS: {
	label: string;
	params?: Record<string, number | string>;
	problem: Problem;
	met: (value: string) => boolean;
}[] = [
	{
		label: "length",
		params: LIMITS.password,
		problem: problem("too_short", { min: LIMITS.password.min }),
		met: (v) =>
			v.length >= LIMITS.password.min && v.length <= LIMITS.password.max,
	},
	{
		label: "lowercase",
		problem: problem("no_lowercase"),
		met: (v) => /[a-z]/.test(v),
	},
	{
		label: "uppercase",
		problem: problem("no_uppercase"),
		met: (v) => /[A-Z]/.test(v),
	},
	{
		label: "digit",
		problem: problem("no_digit"),
		met: (v) => /[0-9]/.test(v),
	},
	{
		label: "special",
		params: { specials: PASSWORD_SPECIALS },
		problem: problem("no_special"),
		met: (v) => [...v].some((c) => PASSWORD_SPECIALS.includes(c)),
	},
	{
		label: "allowed",
		problem: problem("invalid_characters"),
		met: (v) =>
			v.length > 0 &&
			[...v].every(
				(c) => /[A-Za-z0-9]/.test(c) || PASSWORD_SPECIALS.includes(c),
			),
	},
];

export const passwordRules = ({ strong }: { strong: boolean }) =>
	rule("password", (value: string) => {
		if (!value) return problem("required");
		if (!strong) return;
		if (value.length > LIMITS.password.max)
			return problem("too_long", { max: LIMITS.password.max });
		return PASSWORD_CHECKS.find((check) => !check.met(value))?.problem;
	});

export const socialUrlRules = {
	validate: {
		format: (value: string) => {
			try {
				const u = new URL(value);
				if (!["http:", "https:"].includes(u.protocol))
					return fieldText("links.url", "protocol");
			} catch {
				return fieldText("links.url", "invalid_format");
			}
			if (!detectPlatform(value))
				return fieldText("links.url", "unsupported");
			return true;
		},
		unique: (value: string, formValues: { links: Socials[] }) => {
			const key = normalizeUrl(value);
			const count = formValues.links.filter(
				(l) => normalizeUrl(l.url) === key,
			).length;
			return count <= 1 || fieldText("links.url", "duplicate");
		},
	},
};

export const sessionTitleRules = rule("title", (value: string) => {
	const { min, max } = LIMITS.sessionTitle;
	return lengthProblem(value.trim(), min, max);
});

export const campaignTitleRules = rule("title", (value: string) =>
	lengthProblem(value.trim(), 1, LIMITS.campaignTitle.max),
);

export const descriptionRules = rule("description", (value: string) =>
	lengthProblem(value, 0, LIMITS.description.max),
);

export const addressRules = rule("location", (value: string) =>
	lengthProblem(value, 0, LIMITS.address.max),
);

export const seatsRules = rule("maxSeats", (value: number) => {
	const { min, max } = LIMITS.seats;
	// A cleared number input reads as 0.
	if (!value) return problem("required");
	if (value < min) return problem("min", { min });
	if (value > max) return problem("max", { max });
});

export const priceRules = rule("price", (value: string) => {
	if (value && Number(value) < 0) return problem("min", { min: 0 });
});

export const durationRules = rule("durationHours", (value: number) => {
	// NaN is a cleared input: the duration is then left out.
	if (Number.isNaN(value)) return;
	if (value <= 0) return problem("positive");
	if (value > LIMITS.duration.max)
		return problem("max", { max: LIMITS.duration.max });
});
