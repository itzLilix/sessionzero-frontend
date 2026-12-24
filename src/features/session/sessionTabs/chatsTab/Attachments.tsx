import { useState } from "react";
import type { MessageAttachment } from "../../../../types/chat";
import AudioCard from "./AudioCard";
import { FileActions, FileButton, FileCard } from "./FileCard";
import ImageGrid from "./ImageGrid";
import { isAudio, isImage, isVideo, type Upload } from "./uploads";
import VideoCard from "./VideoCard";

/** The files of a message: images as a grid, the rest below it. */
export function MessageAttachments({
	chatId,
	attachments = [],
	pending,
}: {
	chatId: string;
	attachments?: MessageAttachment[];
	/** The message isn't on the server yet, so its files can't be opened. */
	pending: boolean;
}) {
	if (attachments.length === 0) return null;
	const images = attachments.filter(isImage);
	const files = attachments.filter((a) => !isImage(a));
	return (
		<div className="flex flex-col gap-2 pt-1">
			{images.length > 0 && (
				<ImageGrid chatId={chatId} images={images} pending={pending} />
			)}
			{files.map((file) => {
				const common = { chatId, pending };
				if (isVideo(file))
					return <VideoCard key={file.id} file={file} {...common} />;
				if (isAudio(file))
					return <AudioCard key={file.id} file={file} {...common} />;
				return <AttachmentCard key={file.id} file={file} {...common} />;
			})}
		</div>
	);
}

function AttachmentCard({
	chatId,
	file,
	pending,
}: {
	chatId: string;
	file: MessageAttachment;
	pending: boolean;
}) {
	const [error, setError] = useState<string | null>(null);
	return (
		<FileCard
			name={file.fileName}
			size={file.sizeBytes}
			error={error}
			className="max-w-md bg-(--bg-surface)"
		>
			<FileActions
				chatId={chatId}
				fileId={file.id}
				pending={pending}
				onError={setError}
			/>
		</FileCard>
	);
}

/** The files being added to the next message. */
export function UploadTray({
	uploads,
	rejected,
	onRemove,
	onRetry,
}: {
	uploads: Upload[];
	rejected: string[];
	onRemove: (key: string) => void;
	onRetry: (upload: Upload) => void;
}) {
	if (uploads.length === 0 && rejected.length === 0) return null;
	return (
		<div className="flex flex-col gap-1.5 px-2 pb-2">
			{rejected.map((text) => (
				<p key={text} className="text-sm text-(--error) wrap-anywhere">
					{text}
				</p>
			))}
			<div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto">
				{uploads.map((u) => (
					<FileCard
						key={u.key}
						name={u.file.name}
						size={u.file.size}
						error={u.error}
						thumbnail={u.preview}
						progress={
							u.attachment || u.error ? undefined : u.progress
						}
						className="bg-(--bg-elevated)"
					>
						{u.error && (
							<FileButton
								icon="refresh"
								label="Повторить"
								onClick={() => onRetry(u)}
							/>
						)}
						<FileButton
							icon="close"
							label="Убрать"
							onClick={() => onRemove(u.key)}
						/>
					</FileCard>
				))}
			</div>
		</div>
	);
}
