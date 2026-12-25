import { useEffect, useRef, useState } from "react";
import { isCancel } from "axios";
import { errorText } from "../../../../api/mapError";
import { fieldText } from "../../../../i18n/errorText";
import type { MessageAttachment } from "../../../../types/chat";
import { fileIcon } from "../../../../utils/file";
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

export type VideoAttachment = ImageAttachment & { durationMs: number };
export type AudioAttachment = MessageAttachment & { durationMs: number };

// Likewise, the sender's browser could play these.
export const isVideo = (file: MessageAttachment): file is VideoAttachment =>
	file.mimeType.startsWith("video/") &&
	!!file.width &&
	!!file.height &&
	!!file.durationMs;
export const isAudio = (file: MessageAttachment): file is AudioAttachment =>
	file.mimeType.startsWith("audio/") && !!file.durationMs;

const MAX_WIDTH = 448;
const MAX_HEIGHT = 350;
const MIN_SIDE = 64;

/** The size of a lone image or video: fits the message, never enlarged, and panoramas
 * are cropped rather than turned into a thin strip. */
export function singleSize({
	width,
	height,
}: {
	width: number;
	height: number;
}) {
	const scale = Math.min(1, MAX_WIDTH / width, MAX_HEIGHT / height);
	return {
		width: Math.max(MIN_SIDE, Math.round(width * scale)),
		height: Math.max(MIN_SIDE, Math.round(height * scale)),
	};
}

/** Links to the media sent from this page, by attachment id. They point to the
 * picked files, take no memory to speak of, and so are kept for good. */
export const localPreviews = new Map<string, string>();

type Media = {
	url: string;
	width?: number;
	height?: number;
	durationMs?: number;
};

const MEDIA_TIMEOUT = 10_000;

/** Opens an image, audio or video; nothing if the browser can't. */
async function readMedia(file: File): Promise<Media | undefined> {
	const name = file.name.toLowerCase();
	const icon = fileIcon(name);
	const read = LIMITS.upload.extensions.some((ext) => name.endsWith(ext))
		? readImage
		: icon === "audio_file" || icon === "video_file"
			? (url: string) => readPlayable(url, icon === "video_file")
			: undefined;
	if (!read) return;

	const url = URL.createObjectURL(file);
	try {
		return { url, ...(await read(url)) };
	} catch {
		URL.revokeObjectURL(url);
	}
}

async function readImage(url: string) {
	const image = new Image();
	image.src = url;
	await image.decode();
	return { width: image.naturalWidth, height: image.naturalHeight };
}

async function readPlayable(url: string, isVideo: boolean) {
	const media = document.createElement(isVideo ? "video" : "audio");
	const signal = AbortSignal.timeout(MEDIA_TIMEOUT);
	const event = (name: string) =>
		new Promise((resolve, reject) => {
			media.addEventListener(name, resolve, { once: true });
			media.addEventListener("error", reject, { once: true });
			signal.addEventListener("abort", reject, { once: true });
		});
	try {
		const loaded = event("loadedmetadata");
		media.preload = "metadata";
		media.src = url;
		await loaded;
		// Recordings made in a browser don't state their duration; going to the
		// end makes it known.
		if (media.duration === Infinity) {
			const known = event("durationchange");
			media.currentTime = Number.MAX_SAFE_INTEGER;
			await known;
		}
		const durationMs = Math.round(media.duration * 1000);
		if (!(media instanceof HTMLVideoElement)) return { durationMs };
		// Zero if only the sound can be played.
		if (!media.videoWidth) throw new Error("no picture");
		return {
			durationMs,
			width: media.videoWidth,
			height: media.videoHeight,
		};
	} finally {
		media.removeAttribute("src");
		media.load();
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
	const live = useRef(new Map<string, LiveUpload>());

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
			const { url, ...media }: Partial<Media> =
				(await readMedia(file)) ?? {};
			if (url) {
				entry.preview = url;
				if (entry.abort.signal.aborted) return discard(chatID, entry);
				const isImage = media.durationMs === undefined;
				if (isImage) patch(key, { preview: url });
			}
			const attachment = await inTurn(() =>
				uploadFile(chatID, file, {
					signal: entry.abort.signal,
					media,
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

	/** The problems are those the caller found with other files. */
	const add = (files: File[], otherProblems: string[] = []) => {
		const problems = [...otherProblems];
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
