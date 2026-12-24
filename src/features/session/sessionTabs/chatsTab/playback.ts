import { useRef, useState, type SyntheticEvent } from "react";
import { errorText } from "../../../../api/mapError";
import { fileUrl, probeFile } from "./api";
import { localPreviews } from "./uploads";

const RETRY_INTERVAL = 10_000;

let playing: HTMLMediaElement | null = null;

/** Pauses whatever else plays: one thing sounds at a time. */
function handlePlay(e: SyntheticEvent<HTMLMediaElement>) {
	if (playing !== e.currentTarget) playing?.pause();
	playing = e.currentTarget;
}

/** What an audio or video element needs to play a file of a chat. */
export function usePlayback(chatId: string, fileId: string) {
	const [error, setError] = useState<string | null>(null);
	const retriedAt = useRef(0);

	// The element can't refresh an expired session by itself, so ask for the file
	// through the API client, which does, and go on from the same place.
	const handleError = (e: SyntheticEvent<HTMLMediaElement>) => {
		const media = e.currentTarget;
		if (
			media.error?.code === MediaError.MEDIA_ERR_DECODE ||
			Date.now() - retriedAt.current < RETRY_INTERVAL
		)
			return setError("Браузер не может воспроизвести этот файл");

		retriedAt.current = Date.now();
		const { currentTime, paused } = media;
		probeFile(chatId, fileId).then(
			() => {
				media.load();
				media.currentTime = currentTime;
				if (!paused) media.play().catch(() => {});
			},
			(e) => setError(errorText(e)),
		);
	};

	return {
		error,
		clearError: () => {
			retriedAt.current = 0;
			setError(null);
		},
		// The sender plays the picked file, see ChatImage.
		src: localPreviews.get(fileId) ?? fileUrl(chatId, fileId),
		onPlay: handlePlay,
		onError: handleError,
	};
}
