import { useEffect, useMemo, useRef, useState } from "react";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import { useTranslation } from "react-i18next";
import { fieldText } from "../../i18n/errorText";
import { imageProblem, LIMITS } from "../../utils/formRules";

type ImageUploaderProps = {
	currentUrl?: string | null;
	file: File | null;
	onChange: (file: File | null) => void;
	variant: "avatar" | "banner" | "free";
	maxSizeMB?: number;
	/** Shown while there is no image. */
	placeholderIcon?: string;
	/** The image itself opens the file picker, with no buttons below. */
	compact?: boolean;
};

const { extensions } = LIMITS.upload;

const variantClasses = {
	avatar: "w-24 h-24 rounded-full bg-cover",
	banner: "w-128 h-24 rounded-lg bg-cover",
	free: "w-full h-24 rounded-lg bg-fit",
};

export default function ImageUploader({
	currentUrl,
	file,
	onChange,
	variant,
	maxSizeMB = LIMITS.upload.megabytes,
	placeholderIcon = variant === "avatar" ? "person" : "image",
	compact = false,
}: ImageUploaderProps) {
	// Re-renders the message when the language changes.
	useTranslation();
	const [rejected, setRejected] = useState<string | null>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const [isDragging, setIsDragging] = useState(false);

	const preview = useMemo(
		() => (file ? URL.createObjectURL(file) : null),
		[file],
	);

	useEffect(() => {
		return () => {
			if (preview) URL.revokeObjectURL(preview);
		};
	}, [preview]);

	const displayUrl = preview ?? currentUrl;
	const hasImage = Boolean(displayUrl);

	const handleFile = (selected?: File) => {
		if (!selected) return;
		const problem = imageProblem(selected, maxSizeMB);
		if (problem) return setRejected(problem);

		setRejected(null);
		onChange(selected);
	};

	const openPicker = () => inputRef.current?.click();
	const remove = () => {
		setRejected(null);
		onChange(null);
	};

	return (
		<div className="flex flex-col items-center gap-4">
			<div
				onDragOver={(e) => {
					e.preventDefault();
					setIsDragging(true);
				}}
				onDragLeave={() => setIsDragging(false)}
				onDrop={(e) => {
					e.preventDefault();
					setIsDragging(false);
					handleFile(e.dataTransfer.files[0]);
				}}
				className={`${isDragging ? "ring-2 ring-(--accent)" : ""} ${variantClasses[variant]} relative border border-(--border) bg-center bg-no-repeat flex items-center justify-center text-(--text-secondary)`}
				style={
					hasImage
						? { backgroundImage: `url(${displayUrl})` }
						: undefined
				}
			>
				{!hasImage && (
					<Icon
						name={placeholderIcon}
						className={compact ? "text-4xl!" : undefined}
					/>
				)}
				{compact && (
					<button
						type="button"
						aria-label="Выбрать картинку"
						onClick={openPicker}
						className="absolute inset-0 rounded-[inherit] bg-black/50 opacity-0 hover:opacity-100 focus-visible:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
					>
						<Icon
							name="photo_camera"
							className="text-white text-2xl!"
						/>
					</button>
				)}
				{compact && hasImage && (
					<button
						type="button"
						aria-label="Удалить картинку"
						onClick={remove}
						className="absolute top-0 right-0 w-6 h-6 rounded-full border border-(--border) bg-(--bg-elevated) text-(--text-secondary) hover:text-(--text-primary) flex items-center justify-center cursor-pointer"
					>
						<Icon name="close" className="text-base!" />
					</button>
				)}
				<input
					ref={inputRef}
					type="file"
					accept={extensions.join(",")}
					className="hidden"
					onChange={(e) => {
						handleFile(e.target.files?.[0]);
						e.target.value = "";
					}}
				/>
			</div>
			{!compact && (
				<div className="flex flex-col gap-2">
					<Button variant="secondary" csize="sm" onClick={openPicker}>
						Изменить
					</Button>

					<Button
						variant="secondary"
						csize="sm"
						onClick={remove}
						disabled={!hasImage}
					>
						Удалить
					</Button>
				</div>
			)}
			{rejected && (
				<p className="max-w-64 text-center text-sm text-(--error)">
					{fieldText("file", rejected, { max: maxSizeMB })}
				</p>
			)}
		</div>
	);
}
