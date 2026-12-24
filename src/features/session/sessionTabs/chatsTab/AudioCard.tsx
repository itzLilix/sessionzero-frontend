import { useRef, useState } from "react";
import Icon from "../../../../components/ui/Icon";
import { formatDuration, formatFileSize } from "../../../../utils/file";
import { FileActions, FileCard } from "./FileCard";
import { usePlayback } from "./playback";
import type { AudioAttachment } from "./uploads";

/** An audio file with a player. */
export default function AudioCard({
	chatId,
	file,
	pending,
}: {
	chatId: string;
	file: AudioAttachment;
	pending: boolean;
}) {
	const audioRef = useRef<HTMLAudioElement>(null);
	const [paused, setPaused] = useState(true);
	const [time, setTime] = useState(0);
	const [downloadError, setDownloadError] = useState<string | null>(null);
	const { error, clearError, src, onPlay, onError } = usePlayback(
		chatId,
		file.id,
	);
	const duration = file.durationMs / 1000;
	const position = Math.min(time, duration);
	const playing = !paused && !error;

	const toggle = () => {
		const audio = audioRef.current;
		if (!audio) return;
		if (playing) return audio.pause();
		if (error) {
			clearError();
			audio.load();
			audio.currentTime = time;
		}
		// A failure to load comes as an error event.
		audio.play().catch(() => {});
	};

	const seek = (to: number) => {
		if (audioRef.current) audioRef.current.currentTime = to;
		setTime(to);
	};

	return (
		<FileCard
			name={file.fileName}
			size={file.sizeBytes}
			error={error ?? downloadError}
			className="max-w-md bg-(--bg-surface)"
			leading={
				<button
					type="button"
					aria-label={playing ? "Пауза" : "Слушать"}
					title={playing ? "Пауза" : "Слушать"}
					onClick={toggle}
					className="w-10 h-10 shrink-0 rounded-full bg-(--accent) text-white flex items-center justify-center cursor-pointer hover:brightness-110 transition-[filter]"
				>
					<Icon name={playing ? "pause" : "play_arrow"} />
				</button>
			}
			details={
				<>
					<input
						type="range"
						aria-label="Перемотка"
						aria-valuetext={`${formatDuration(time)} из ${formatDuration(duration)}`}
						min={0}
						max={duration}
						step="any"
						value={position}
						onChange={(e) => seek(e.target.valueAsNumber)}
						style={{
							background: `linear-gradient(to right, var(--accent) ${(position / duration) * 100}%, var(--border) 0)`,
						}}
						className="block w-full h-1 my-2 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:size-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-(--accent) [&::-moz-range-thumb]:size-3 [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-(--accent)"
					/>
					<span className="block truncate text-sm tabular-nums text-(--text-muted)">
						{formatDuration(time)} / {formatDuration(duration)} ·{" "}
						{formatFileSize(file.sizeBytes)}
					</span>
				</>
			}
		>
			<audio
				ref={audioRef}
				src={src}
				preload="none"
				onPlay={(e) => {
					setPaused(false);
					onPlay(e);
				}}
				onPause={() => setPaused(true)}
				onEnded={() => {
					setPaused(true);
					seek(0);
				}}
				onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
				onError={onError}
			/>
			<FileActions
				chatId={chatId}
				fileId={file.id}
				pending={pending}
				onError={setDownloadError}
			/>
		</FileCard>
	);
}
