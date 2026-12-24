import { useEffect, useRef, useState } from "react";
import { isCancel } from "axios";
import { errorText } from "../../../../api/mapError";
import { fieldText } from "../../../../i18n/errorText";
import type { MessageAttachment } from "../../../../types/chat";
import { LIMITS } from "../../../../utils/formRules";
import { discardFile, uploadFile } from "./api";

export type Upload = {
	key: string;
	file: File;
	/** From 0 to 1. */
	progress: number;
	error?: string;
	/** Set once the file is on the server. */
	attachment?: MessageAttachment;
};

const { count: MAX_COUNT, megabytes: MAX_MEGABYTES } = LIMITS.attachments;

// Browsers open about six connections to a host; the rest of the app needs some.
const MAX_PARALLEL = 3;
let running = 0;
const waiting: (() => void)[] = [];

async function inTurn<T>(task: () => Promise<T>): Promise<T> {
	if (running < MAX_PARALLEL) running++;
	else await new Promise<void>((resolve) => waiting.push(resolve));
	try {
		return await task();
	} finally {
		const next = waiting.shift();
		if (next) next();
		else running--;
	}
}

function fileProblem(file: File) {
	if (file.size === 0) return fieldText("file", "empty");
	if (file.size > MAX_MEGABYTES * 1024 * 1024)
		return fieldText("file", "too_large", { max: MAX_MEGABYTES });
}

/** The files picked for the next message. They upload right away, and those not
 * sent by the time the composer is gone are deleted from the server. */
export function useUploads(chatID: string) {
	const [uploads, setUploads] = useState<Upload[]>([]);
	const [rejected, setRejected] = useState<string[]>([]);
	const live = useRef(
		new Map<string, { abort: AbortController; id?: string }>(),
	);

	const drop = (key: string) => {
		const entry = live.current.get(key);
		live.current.delete(key);
		entry?.abort.abort();
		if (entry?.id) discardFile(chatID, entry.id).catch(() => {});
	};

	useEffect(() => {
		const entries = live.current;
		return () => {
			for (const { abort, id } of entries.values()) {
				abort.abort();
				if (id) discardFile(chatID, id).catch(() => {});
			}
			entries.clear();
		};
	}, [chatID]);

	const patch = (key: string, change: Partial<Upload>) =>
		setUploads((prev) =>
			prev.map((u) => (u.key === key ? { ...u, ...change } : u)),
		);

	const start = async (key: string, file: File) => {
		const abort = new AbortController();
		live.current.set(key, { abort });
		try {
			const attachment = await inTurn(() =>
				uploadFile(chatID, file, {
					signal: abort.signal,
					onProgress: (progress) => patch(key, { progress }),
				}),
			);
			live.current.set(key, { abort, id: attachment.id });
			patch(key, { attachment, progress: 1 });
		} catch (e) {
			if (!isCancel(e)) patch(key, { error: errorText(e) });
		}
	};

	const add = (files: File[]) => {
		const problems: string[] = [];
		const accepted: Upload[] = [];
		for (const file of files) {
			const problem = fileProblem(file);
			if (problem) problems.push(`${file.name}: ${problem}`);
			else
				accepted.push({ key: crypto.randomUUID(), file, progress: 0 });
		}
		const room = MAX_COUNT - uploads.length;
		if (accepted.length > room)
			problems.push(fieldText("file", "too_many", { max: MAX_COUNT }));

		const added = accepted.slice(0, room);
		setRejected(problems);
		setUploads((prev) => [...prev, ...added]);
		added.forEach((u) => start(u.key, u.file));
	};

	const remove = (key: string) => {
		drop(key);
		setRejected([]);
		setUploads((prev) => prev.filter((u) => u.key !== key));
	};

	const retry = (upload: Upload) => {
		patch(upload.key, { error: undefined, progress: 0 });
		start(upload.key, upload.file);
	};

	/** Hands the uploaded files over to a message. */
	const take = () => {
		live.current.clear();
		setUploads([]);
		setRejected([]);
		return uploads.flatMap((u) => u.attachment ?? []);
	};

	return {
		uploads,
		rejected,
		ready: uploads.every((u) => u.attachment),
		add,
		remove,
		retry,
		take,
	};
}
