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
	/** A link to the picked file, if it is an image. */
	preview?: string;
	/** Set once the file is on the server. */
	attachment?: MessageAttachment;
};

export type ImageAttachment = MessageAttachment & {
	width: number;
	height: number;
};

/** Images whose size is unknown could not be read by the sender's browser. */
export const isImage = (file: MessageAttachment): file is ImageAttachment =>
	file.mimeType.startsWith("image/") && !!file.width && !!file.height;

/** Links to the images sent from this page, by attachment id. They point to the
 * picked files, take no memory to speak of, and so are kept for good. */
export const localPreviews = new Map<string, string>();

/** Opens the file as an image; nothing if it isn't one the browser can show. */
async function readImage(file: File) {
	const name = file.name.toLowerCase();
	if (!LIMITS.upload.extensions.some((ext) => name.endsWith(ext))) return;
	const url = URL.createObjectURL(file);
	const image = new Image();
	image.src = url;
	try {
		await image.decode();
		return { url, width: image.naturalWidth, height: image.naturalHeight };
	} catch {
		URL.revokeObjectURL(url);
	}
}

type LiveUpload = { abort: AbortController; id?: string; preview?: string };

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

function discard(chatID: string, { abort, id, preview }: LiveUpload) {
	abort.abort();
	if (preview) URL.revokeObjectURL(preview);
	if (id) discardFile(chatID, id).catch(() => {});
}

/** The files picked for the next message. They upload right away, and those not
 * sent by the time the composer is gone are deleted from the server. */
export function useUploads(chatID: string) {
	const [uploads, setUploads] = useState<Upload[]>([]);
	const [rejected, setRejected] = useState<string[]>([]);
	const live = useRef(
		new Map<string, LiveUpload>(),
	);

	const drop = (key: string) => {
		const entry = live.current.get(key);
		live.current.delete(key);
		if (entry) discard(chatID, entry);
	};

	useEffect(() => {
		const entries = live.current;
		return () => {
			for (const entry of entries.values()) discard(chatID, entry);
			entries.clear();
		};
	}, [chatID]);

	const patch = (key: string, change: Partial<Upload>) =>
		setUploads((prev) =>
			prev.map((u) => (u.key === key ? { ...u, ...change } : u)),
		);

	const start = async (key: string, file: File) => {
		const entry: LiveUpload = { abort: new AbortController() };
		live.current.set(key, entry);
		try {
			const image = await readImage(file);
			if (image) {
				entry.preview = image.url;
				if (entry.abort.signal.aborted) return discard(chatID, entry);
				patch(key, { preview: image.url });
			}
			const attachment = await inTurn(() =>
				uploadFile(chatID, file, {
					signal: entry.abort.signal,
					image,
					onProgress: (progress) => patch(key, { progress }),
				}),
			);
			entry.id = attachment.id;
			if (entry.abort.signal.aborted) return discard(chatID, entry);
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
		drop(upload.key);
		patch(upload.key, { error: undefined, progress: 0, preview: undefined });
		start(upload.key, upload.file);
	};

	/** Hands the uploaded files over to a message. */
	const take = () => {
		for (const { id, preview } of live.current.values())
			if (id && preview) localPreviews.set(id, preview);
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
