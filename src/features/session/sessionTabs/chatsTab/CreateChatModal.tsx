import clsx from "clsx";
import { useState } from "react";
import AvatarImage from "../../../../components/ui/AvatarImage";
import Icon from "../../../../components/ui/Icon";
import type { IUserBrief } from "../../../../types/userCard";
import Button from "../../../../components/ui/Button";
import Input from "../../../../components/ui/inputs/Input";
import { LabeledInput } from "../../../../components/ui/inputs/InputLabel";
import CloseButton from "../../../../components/ui/CloseButton";
import { errorText } from "../../../../api/mapError";
import type { ChatSummary } from "../../../../types/chat";
import { LIMITS } from "../../../../utils/formRules";
import ImageUploader from "../../../settings/ImageUploader";
import { useSessionRole } from "../../SessionContext";
import { useCreateGroupMutation, useOpenDirectMutation } from "./queries";

/** Starts a group or, with a single person picked, a direct chat. */
export default function CreateChatModal({
	people,
	onClose,
	onCreated,
}: {
	/** Everyone who can be added, without the current user. */
	people: IUserBrief[];
	onClose: () => void;
	onCreated: (chat: ChatSummary) => void;
}) {
	const sessionId = useSessionRole().sessionData.session.id;
	const createGroup = useCreateGroupMutation(sessionId);
	const openDirect = useOpenDirectMutation(sessionId);
	const pending = createGroup.isPending || openDirect.isPending;
	const [error, setError] = useState<string | null>(null);

	const [step, setStep] = useState<1 | 2>(1);
	const [selectedIds, setSelectedIds] = useState<string[]>([]);
	const [title, setTitle] = useState("");
	const [image, setImage] = useState<File | null>(null);

	const toggleUser = (id: string) => {
		setSelectedIds((prev) =>
			prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
		);
	};

	const fallbackTitle = selectedIds
		.slice(0, 2)
		.map((id) => people.find((p) => p.id === id)?.displayName)
		.filter(Boolean)
		.join(", ")
		.slice(0, LIMITS.chatTitle.max);

	const report = {
		onSuccess: onCreated,
		onError: (e: Error) => setError(errorText(e)),
	};

	const handleCreateGroup = () => {
		setError(null);
		createGroup.mutate(
			{
				memberIds: selectedIds,
				title: title.trim() || fallbackTitle,
				picture: image ?? undefined,
			},
			report,
		);
	};

	const handleOpenDirect = () => {
		setError(null);
		openDirect.mutate(selectedIds[0], report);
	};

	const goTo = (next: 1 | 2) => {
		setError(null);
		setStep(next);
	};

	return (
		<div
			className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
			onMouseDown={(e) => {
				if (e.target === e.currentTarget) onClose();
			}}
		>
			<div className="w-full max-w-md rounded-2xl border border-(--border) bg-(--bg-card) shadow-xl">
				{/* Header */}
				<header className="flex items-center justify-between border-b border-(--border) px-5 py-4">
					<div>
						<h2 className="text-2xl font-display text-(--text-primary)">
							{step === 1 ? "Новый чат" : "Новая группа"}
						</h2>
					</div>

					<CloseButton onClose={onClose} />
				</header>

				{/* Step 1 */}
				{step === 1 && (
					<div className="p-4">
						<LabeledInput label="Выберите участников">
							<div className="max-h-80 overflow-y-auto flex flex-col gap-1 py-3">
								{people.length === 0 && (
									<p className="text-(--text-secondary)">
										Пока некого пригласить
									</p>
								)}
								{people.map((user) => {
									const selected = selectedIds.includes(
										user.id,
									);

									return (
										<button
											key={user.id}
											type="button"
											onClick={() => toggleUser(user.id)}
											className={clsx(
												"flex items-center gap-3 rounded-xl p-2 text-left transition-colors cursor-pointer",
												selected
													? "bg-(--bg-elevated)"
													: "hover:bg-(--bg-elevated)",
											)}
										>
											<AvatarImage
												src={user.avatarUrl}
												alt={user.displayName}
												size="md"
											/>

											<span className="min-w-0 flex-1 truncate text-(--text-primary)">
												{user.displayName}
											</span>

											<div
												className={clsx(
													"w-5 h-5 rounded-full border flex items-center justify-center shrink-0",
													selected
														? "bg-(--accent) border-(--accent) text-white"
														: "border-(--border)",
												)}
											>
												{selected && (
													<Icon
														name="check"
														className="text-sm!"
													/>
												)}
											</div>
										</button>
									);
								})}
							</div>
						</LabeledInput>

						<div className="mt-5 flex justify-end gap-3">
							<Button
								disabled={selectedIds.length !== 1 || pending}
								onClick={handleOpenDirect}
							>
								Личный чат
							</Button>
							<Button
								disabled={selectedIds.length === 0 || pending}
								onClick={() => goTo(2)}
								variant={"primary"}
							>
								Создать группу
							</Button>
						</div>
					</div>
				)}

				{/* Step 2 */}
				{step === 2 && (
					<div className="p-5">
						<div className="flex flex-col items-center gap-4">
							<ImageUploader
								file={image}
								onChange={setImage}
								variant="avatar"
								placeholderIcon="groups"
								compact
							/>

							<div className="w-full">
								<LabeledInput label="Название">
									<Input
										value={title}
										onChange={(e) =>
											setTitle(e.target.value)
										}
										placeholder={fallbackTitle}
										maxLength={LIMITS.chatTitle.max}
									/>
								</LabeledInput>
							</div>
						</div>

						<div className="mt-6 flex justify-between">
							<Button onClick={() => goTo(1)} disabled={pending}>
								Назад
							</Button>

							<Button
								onClick={handleCreateGroup}
								variant={"primary"}
								disabled={pending}
							>
								{createGroup.isPending
									? "Создание..."
									: "Создать"}
							</Button>
						</div>
					</div>
				)}

				{error && (
					<p className="px-5 pb-4 text-center text-sm text-(--error)">
						{error}
					</p>
				)}
			</div>
		</div>
	);
}
