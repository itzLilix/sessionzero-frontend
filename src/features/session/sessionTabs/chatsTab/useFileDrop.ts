import { useEffect, useState, type DragEvent } from "react";

const hasFiles = (transfer: DataTransfer | null) =>
	!!transfer?.types.includes("Files");

/** Lets files be dropped on an element. Missing it, or dropping while disabled,
 * does nothing instead of opening the file in place of the page. */
export function useFileDrop(
	enabled: boolean,
	onDrop: (files: File[], problems: string[]) => void,
) {
	const [isOver, setIsOver] = useState(false);

	useEffect(() => {
		const ignore = (e: globalThis.DragEvent) => {
			if (e.defaultPrevented || !hasFiles(e.dataTransfer)) return;
			e.preventDefault();
			if (e.dataTransfer) e.dataTransfer.dropEffect = "none";
		};
		window.addEventListener("dragover", ignore);
		window.addEventListener("drop", ignore);
		return () => {
			window.removeEventListener("dragover", ignore);
			window.removeEventListener("drop", ignore);
		};
	}, []);

	return {
		isOver: isOver && enabled,
		handlers: {
			onDragOver: (e: DragEvent) => {
				if (!enabled || !hasFiles(e.dataTransfer)) return;
				e.preventDefault();
				e.dataTransfer.dropEffect = "copy";
				setIsOver(true);
			},
			onDragLeave: (e: DragEvent) => {
				// Also fires on the way from one child to another.
				if (!e.currentTarget.contains(e.relatedTarget as Node | null))
					setIsOver(false);
			},
			onDrop: (e: DragEvent) => {
				setIsOver(false);
				if (!enabled || !hasFiles(e.dataTransfer)) return;
				e.preventDefault();
				const files: File[] = [];
				const problems: string[] = [];
				for (const item of e.dataTransfer.items) {
					const file = item.getAsFile();
					if (!file) continue;
					if (item.webkitGetAsEntry()?.isDirectory)
						problems.push(`${file.name}: папку отправить нельзя`);
					else files.push(file);
				}
				onDrop(files, problems);
			},
		},
	};
}
