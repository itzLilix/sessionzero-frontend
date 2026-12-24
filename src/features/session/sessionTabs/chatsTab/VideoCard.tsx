import { useState } from "react";
import { formatDuration, formatFileSize } from "../../../../utils/file";
import { FileActions, FileButton, FileCard } from "./FileCard";
import { usePlayback } from "./playback";
import { singleSize, type VideoAttachment } from "./uploads";

/** A video in the browser's own player. */
export default function VideoCard({
	chatId,
	file,
	pending,
}: {
	chatId: string;
	file: VideoAttachment;
	pending: boolean;
}) {
	const [downloadError, setDownloadError] = useState<string | null>(null);
	const { error, clearError, src, onPlay, onError } = usePlayback(
		chatId,
		file.id,
	);
	const { width, height } = singleSize(file);
	const actions = (
		<FileActions
			chatId={chatId}
			fileId={file.id}
			pending={pending}
			onError={setDownloadError}
		/>
	);

	if (error) {
		return (
			<FileCard
				name={file.fileName}
				size={file.sizeBytes}
				error={downloadError ?? error}
				className="max-w-md bg-(--bg-surface)"
			>
				<FileButton
					icon="refresh"
					label="Повторить"
					onClick={clearError}
				/>
				{actions}
			</FileCard>
		);
	}
	return (
		<div className="max-w-md overflow-hidden rounded-lg border border-(--border) bg-(--bg-surface)">
			<video
				src={src}
				controls
				playsInline
				preload="metadata"
				aria-label={file.fileName}
				style={{ aspectRatio: `${width} / ${height}` }}
				className="block w-full max-h-[350px] bg-black"
				onPlay={onPlay}
				onError={onError}
			/>
			<div className="flex items-center gap-3 px-2 py-1">
				<p
					title={downloadError ?? file.fileName}
					className="min-w-0 flex-1 truncate text-sm text-(--text-muted)"
				>
					{downloadError ? (
						<span className="text-(--error)">{downloadError}</span>
					) : (
						<>
							<span className="text-(--text-secondary)">
								{file.fileName}
							</span>
							{` · ${formatDuration(file.durationMs / 1000)} · ${formatFileSize(file.sizeBytes)}`}
						</>
					)}
				</p>
				<div className="flex shrink-0">{actions}</div>
			</div>
		</div>
	);
}
