import { Link } from "react-router-dom";
import { useForm, type SubmitHandler } from "react-hook-form";
import Input from "../../components/ui/inputs/Input";
import Tab from "../../components/ui/Tab";
import Button from "../../components/ui/Button";
import { LabeledInput } from "../../components/ui/inputs/InputLabel";
import Field from "../../components/ui/inputs/Field";
import ErrorMessage from "../../components/ui/inputs/ErrorMessage";
import { applyFieldErrors, errorText } from "../../api/mapError";
import PasswordChecklist from "./PasswordChecklist";
import { useLoginMutation, useSignupMutation } from "./queries";
import { useAuthModal } from "./authModalStore";
import {
	emailRules,
	usernameRules,
	optionalDisplayNameRules,
	passwordRules,
} from "../../utils/formRules";
import Logo from "../../components/ui/Logo";
import OrDivider from "../../components/ui/OrDivider";

type FormInput = {
	email: string;
	username: string;
	displayName: string;
	password: string;
};

const SIGNUP_FIELDS = ["email", "username", "displayName", "password"] as const;

export default function AuthModal() {
	const isOpen = useAuthModal((s) => s.isOpen);
	const modalType = useAuthModal((s) => s.modalType);
	const open = useAuthModal((s) => s.open);
	const close = useAuthModal((s) => s.close);

	const isLogin = modalType === "login";

	const login = useLoginMutation();
	const signup = useSignupMutation();

	const {
		handleSubmit,
		control,
		reset,
		setError,
		watch,
		formState: { errors },
	} = useForm<FormInput>({
		mode: "onTouched",
		defaultValues: {
			email: "",
			username: "",
			displayName: "",
			password: "",
		},
	});

	const onSubmit: SubmitHandler<FormInput> = async (data) => {
		try {
			if (isLogin) {
				await login.mutateAsync(data);
			} else {
				if (data.displayName === "") data.displayName = data.username;
				await signup.mutateAsync(data);
			}
			close();
		} catch (error) {
			const placed = applyFieldErrors(error, setError, (field) =>
				isLogin ? undefined : SIGNUP_FIELDS.find((f) => f === field),
			);
			if (!placed) setError("root", { message: errorText(error) });
		}
	};

	const handleClose = () => {
		reset();
		close();
	};

	if (!isOpen) return null;

	return (
		<>
			<div
				className="fixed inset-0 bg-black/20 z-105"
				onClick={handleClose}
			></div>
			<div className="fixed h-fit min-h-180 max-h-dvh overflow-y-auto w-150 m-auto inset-0 bg-(--bg-base-tp) backdrop-blur-lg flex items-stretch justify-start flex-col rounded-2xl border border-(--border) p-12 gap-6 z-110 animate-fade-in">
				<div className="text-3xl font-display text-(--text-primary) select-none mx-auto mt-6">
					<Logo />
				</div>
				<nav className="w-full flex justify-center gap-6 text-3xl">
					<Tab
						isActive={isLogin}
						onClick={() => {
							reset();
							open("login");
						}}
					>
						Вход
					</Tab>
					<Tab
						isActive={!isLogin}
						onClick={() => {
							reset();
							open("register");
						}}
					>
						Регистрация
					</Tab>
				</nav>

				<form
					key={modalType}
					onSubmit={handleSubmit(onSubmit)}
					className="flex flex-col gap-6 relative"
				>
					<ErrorMessage errMsg={errors.root?.message} />

					<Field
						name="email"
						control={control}
						rules={emailRules}
						label="Электронная почта"
					>
						{(field) => (
							<Input
								{...field}
								csize="md"
								className="w-full"
								type="email"
							/>
						)}
					</Field>

					{!isLogin && (
						<Field
							name="username"
							control={control}
							rules={usernameRules}
							label="Имя пользователя"
						>
							{(field) => (
								<Input
									{...field}
									csize="md"
									className="w-full"
								/>
							)}
						</Field>
					)}

					{!isLogin && (
						<Field
							name="displayName"
							control={control}
							rules={optionalDisplayNameRules}
							label="Отображаемое имя (необязательно)"
						>
							{(field) => (
								<Input
									{...field}
									csize="md"
									className="w-full"
									maxLength={100}
									placeholder={watch("username")}
								/>
							)}
						</Field>
					)}

					<LabeledInput label="Пароль">
						<Field
							name="password"
							control={control}
							rules={passwordRules({ strong: !isLogin })}
						>
							{(field) => (
								<Input
									{...field}
									type="password"
									csize="md"
									className="w-full"
								/>
							)}
						</Field>
						{!isLogin && <PasswordChecklist value={watch("password")} />}
						{isLogin && (
							<Link
								to="/auth/reset-password"
								onClick={handleClose}
								className="text-sm text-(--text-secondary) hover:text-(--accent) self-center mt-2"
							>
								Сброс пароля
							</Link>
						)}
					</LabeledInput>

					<Button
						variant="primary"
						csize="md"
						type="submit"
						className="mx-6 mt-6"
						disabled={login.isPending || signup.isPending}
					>
						{isLogin ? "Войти" : "Зарегистрироваться"}
					</Button>
				</form>

				{isLogin && <OrDivider className="my-12" />}
			</div>
		</>
	);
}
