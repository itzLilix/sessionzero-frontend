import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
	updateProfile,
	uploadAvatar,
	deleteAvatar,
	uploadBanner,
	deleteBanner,
} from "./api";
import { authKeys } from "../auth/queries";
import { profileKeys } from "../profile/queries";
import type { Socials } from "../socials/types";
import type { IUser } from "../../types/user";

export type UpdateProfileInput = {
	displayName: string;
	username: string;
	bio: string;
	links: Socials[];
};

export type SaveProfileInput = {
	patch: Partial<UpdateProfileInput>;
	avatar: File | null | "unchanged";
	banner: File | null | "unchanged";
};

export type SavePart = "profile" | "avatar" | "banner";

/** The parts are saved independently, so some may fail while others succeed. */
export class SaveProfileError extends Error {
	failures: { part: SavePart; error: unknown }[];

	constructor(failures: SaveProfileError["failures"]) {
		super("saving the profile failed");
		this.name = "SaveProfileError";
		this.failures = failures;
	}
}

export function useUpdateProfileMutation() {
	const qc = useQueryClient();

	return useMutation({
		mutationFn: async ({ patch, avatar, banner }: SaveProfileInput) => {
			const calls: [SavePart, Promise<IUser>][] = [];
			const add = (part: SavePart, call: Promise<IUser>) =>
				calls.push([part, call]);

			if (Object.keys(patch).length > 0)
				add("profile", updateProfile(patch));

			if (avatar instanceof File) add("avatar", uploadAvatar(avatar));
			else if (avatar === null) add("avatar", deleteAvatar());

			if (banner instanceof File) add("banner", uploadBanner(banner));
			else if (banner === null) add("banner", deleteBanner());

			const results = await Promise.allSettled(calls.map(([, c]) => c));
			const failures = results.flatMap((r, i) =>
				r.status === "rejected"
					? [{ part: calls[i][0], error: r.reason as unknown }]
					: [],
			);
			if (failures.length > 0) throw new SaveProfileError(failures);
		},
		// Awaited so the form resets onto the saved values, not the old ones.
		onSettled: () =>
			Promise.all([
				qc.invalidateQueries({ queryKey: authKeys.me }),
				qc.invalidateQueries({ queryKey: profileKeys.all }),
			]),
	});
}
