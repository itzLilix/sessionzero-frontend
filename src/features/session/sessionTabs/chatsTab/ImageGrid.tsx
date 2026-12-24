import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import Icon from "../../../../components/ui/Icon";
import { formatFileSize } from "../../../../utils/file";
import { fileUrl, probeFile } from "./api";
import { FileActions, FileButton } from "./FileCard";
import { localPreviews, type ImageAttachment } from "./uploads";

const MAX_WIDTH = 448;
const MAX_HEIGHT = 350;
const MIN_SIDE = 64;

// How many images go to each row, by their number. Three have their own layout.
const ROWS: Record<number, number[]> = {
	2: [2],
	4: [2, 2],
	5: [2, 3],
	6: [3, 3],
	7: [1, 3, 3],
	8: [2, 3, 3],
	9: [3, 3, 3],
	10: [1, 3, 3, 3],
};
// Out of six columns.
const ROW_TILE: Record<number, string> = {
	1: "col-span-6 aspect-[2/1]",
	2: "col-span-3 aspect-[4/3]",
	3: "col-span-2 aspect-square",
};
const THREE = [
	"col-span-4 row-span-2 aspect-square",
	"col-span-2 aspect-square",
	"col-span-2 aspect-square",
];

function tileClasses(count: number): string[] {
	if (count === 3) return THREE;
	const rows = ROWS[count] ?? Array(Math.ceil(count / 3)).fill(3);
	return rows.flatMap((size: number) => Array(size).fill(ROW_TILE[size]));
}

/** The size of a lone image: fits the message, never enlarged, and panoramas
 * are cropped rather than turned into a thin strip. */
function singleSize({ width, height }: ImageAttachment) {
	const scale = Math.min(1, MAX_WIDTH / width, MAX_HEIGHT / height);
	return {
		width: Math.max(MIN_SIDE, Math.round(width * scale)),
		height: Math.max(MIN_SIDE, Math.round(height * scale)),
	};
}

/** The images of a message; a click opens them full screen. */
export default function ImageGrid({
	chatId,
	images,
	pending,
}: {
	chatId: string;
	images: ImageAttachment[];
	pending: boolean;
}) {
	const [opened, setOpened] = useState<number | null>(null);
	const single = images.length === 1;
	const classes = tileClasses(images.length);

	return (
		<>
			<div
				className={clsx(
					"max-w-md",
					!single && "grid grid-cols-6 gap-1 rounded-lg overflow-hidden",
				)}
			>
				{images.map((image, i) => (
					<button
						key={image.id}
						type="button"
						aria-label={`Открыть ${image.fileName}`}
						onClick={() => setOpened(i)}
						style={
							single
								? {
										width: singleSize(image).width,
										aspectRatio: `${singleSize(image).width} / ${singleSize(image).height}`,
									}
								: undefined
						}
						className={clsx(
							"block max-w-full min-w-0 overflow-hidden bg-(--bg-elevated) cursor-pointer hover:brightness-90 transition-[filter] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--accent)",
							single ? "rounded-lg" : classes[i],
						)}
					>
						<ChatImage
							chatId={chatId}
							image={image}
							className="w-full h-full object-cover"
						/>
					</button>
				))}
			</div>
			{opened !== null && (
				<ImageViewer
					chatId={chatId}
					images={images}
					index={Math.min(opened, images.length - 1)}
					pending={pending}
					onIndexChange={setOpened}
					onClose={() => setOpened(null)}
				/>
			)}
		</>
	);
}

function ChatImage({
	chatId,
	image,
	className,
}: {
	chatId: string;
	image: ImageAttachment;
	className?: string;
}) {
	const [attempt, setAttempt] = useState(0);
	const [failed, setFailed] = useState(false);

	// An image can't refresh an expired session by itself, so on the first
	// failure ask for the file through the API client, which does, and reload.
	const handleError = () => {
		if (attempt > 0) return setFailed(true);
		probeFile(chatId, image.id).then(
			() => setAttempt(1),
			() => setFailed(true),
		);
	};

	if (failed) {
		return (
			<span className="w-full h-full min-h-16 flex flex-col items-center justify-center gap-1 p-2 text-sm text-(--text-muted)">
				<Icon name="broken_image" />
				Не удалось загрузить
			</span>
		);
	}
	return (
		<img
			key={attempt}
			// The sender keeps seeing the picked file: it is at hand, and the
			// server doesn't give it out until the message is saved.
			src={localPreviews.get(image.id) ?? fileUrl(chatId, image.id)}
			alt={image.fileName}
			width={image.width}
			height={image.height}
			draggable={false}
			onError={handleError}
			className={className}
		/>
	);
}

function ImageViewer({
	chatId,
	images,
	index,
	pending,
	onIndexChange,
	onClose,
}: {
	chatId: string;
	images: ImageAttachment[];
	index: number;
	pending: boolean;
	onIndexChange: (index: number) => void;
	onClose: () => void;
}) {
	const dialogRef = useRef<HTMLDialogElement>(null);
	const [error, setError] = useState<string | null>(null);
	const image = images[index];
	const many = images.length > 1;

	useEffect(() => {
		if (!dialogRef.current?.open) dialogRef.current?.showModal();
	}, []);

	const step = (by: number) => {
		setError(null);
		onIndexChange((index + by + images.length) % images.length);
	};

	return (
		<dialog
			ref={dialogRef}
			aria-label={image.fileName}
			onClose={onClose}
			onKeyDown={(e) => {
				if (!many) return;
				if (e.key === "ArrowLeft") step(-1);
				if (e.key === "ArrowRight") step(1);
			}}
			className="fixed inset-0 m-0 w-screen h-screen max-w-none max-h-none bg-black/95 backdrop:bg-transparent text-(--text-primary) outline-none"
		>
			<div className="w-full h-full flex flex-col">
				<header className="flex items-center gap-4 px-4 h-14 shrink-0">
					<div className="min-w-0 flex-1">
						<p className="truncate">{image.fileName}</p>
						<p
							className={clsx(
								"text-sm truncate",
								error
									? "text-(--error)"
									: "text-(--text-secondary)",
							)}
						>
							{error ??
								[
									many && `${index + 1} из ${images.length}`,
									`${image.width}×${image.height}`,
									formatFileSize(image.sizeBytes),
								]
									.filter(Boolean)
									.join(" · ")}
						</p>
					</div>
					<div className="flex gap-1 shrink-0">
						{!pending && (
							<a
								href={fileUrl(chatId, image.id)}
								target="_blank"
								rel="noreferrer"
								aria-label="Открыть оригинал"
								title="Открыть оригинал"
								className="p-1 rounded-md flex items-center justify-center text-(--text-secondary) hover:text-(--text-primary) transition-colors"
							>
								<Icon name="open_in_new" className="text-xl!" />
							</a>
						)}
						<FileActions
							chatId={chatId}
							fileId={image.id}
							pending={pending}
							onError={setError}
						/>
						<FileButton
							icon="close"
							label="Закрыть"
							onClick={() => dialogRef.current?.close()}
						/>
					</div>
				</header>
				<div
					className="relative flex-1 min-h-0 flex items-center justify-center px-16 pb-6"
					onClick={(e) => {
						if (e.target === e.currentTarget)
							dialogRef.current?.close();
					}}
				>
					<ChatImage
						key={image.id}
						chatId={chatId}
						image={image}
						className="max-w-full max-h-full w-auto h-auto object-contain rounded-md"
					/>
					{many && (
						<>
							<ViewerArrow
								icon="chevron_left"
								label="Предыдущая"
								className="left-3"
								onClick={() => step(-1)}
							/>
							<ViewerArrow
								icon="chevron_right"
								label="Следующая"
								className="right-3"
								onClick={() => step(1)}
							/>
						</>
					)}
				</div>
			</div>
		</dialog>
	);
}

function ViewerArrow({
	icon,
	label,
	className,
	onClick,
}: {
	icon: string;
	label: string;
	className: string;
	onClick: () => void;
}) {
	return (
		<button
			type="button"
			aria-label={label}
			title={label}
			onClick={onClick}
			className={clsx(
				"absolute top-1/2 -translate-y-1/2 w-10 h-10 rounded-full border border-(--border) bg-(--bg-card) text-(--text-secondary) hover:text-(--text-primary) transition-colors flex items-center justify-center cursor-pointer",
				className,
			)}
		>
			<Icon name={icon} />
		</button>
	);
}
