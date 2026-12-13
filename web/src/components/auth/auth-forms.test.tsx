import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { CheckEmailView } from "./CheckEmailView";
import { LoginView } from "./LoginView";
import { ResetPasswordView } from "./ResetPasswordView";
import { SignUpView } from "./SignUpView";
import { VERIFIED_LOGIN_INTERVAL_MS } from "./use-auth-forms";
import { VerifyEmailView } from "./VerifyEmailView";

const auth = vi.hoisted(() => ({
  login: vi.fn(),
  signUp: vi.fn(),
  resendVerificationEmail: vi.fn(),
  forgotPassword: vi.fn(),
  verifyEmail: vi.fn(),
  verifyEmailCode: vi.fn(),
  resetPassword: vi.fn(),
}));
vi.mock("@/lib/auth", async (importOriginal) => ({ ...(await importOriginal<object>()), ...auth }));

const navigation = vi.hoisted(() => ({ search: "", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(navigation.search),
  useRouter: () => ({ replace: navigation.replace }),
}));

const PASSWORD = "Test-Passw0rd";

beforeEach(() => {
  vi.resetAllMocks();
});

/** The views get the email from AuthScreen, which shares it between them */
function WithEmail({ view }: { view: (email: string, setEmail: (email: string) => void) => React.ReactNode }) {
  const [email, setEmail] = useState("");
  return <>{view(email, setEmail)}</>;
}

describe("LoginView", () => {
  const showCheckEmail = vi.fn();
  const renderLogin = () =>
    render(
      <WithEmail
        view={(email, setEmail) => (
          <LoginView
            email={email}
            setEmail={setEmail}
            onBack={() => {}}
            showSignUp={() => {}}
            showForgotPassword={() => {}}
            showCheckEmail={showCheckEmail}
          />
        )}
      />,
    );

  it("logs in with the trimmed email once both fields are filled", async () => {
    auth.login.mockResolvedValue(undefined);
    renderLogin();
    const user = userEvent.setup();
    const submit = screen.getByRole("button", { name: "Log in" }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    await user.type(screen.getByPlaceholderText("Email"), " alice@example.com ");
    expect(submit.disabled).toBe(true);
    await user.type(screen.getByPlaceholderText("Password"), PASSWORD);
    await user.click(submit);

    expect(auth.login).toHaveBeenCalledWith("alice@example.com", PASSWORD);
  });

  it("shows the hint to verify the email if it isn't verified yet", async () => {
    auth.login.mockRejectedValue(
      new ApiError("server", { status: 403, code: "EmailVerificationError", message: "Verify your email first." }),
    );
    renderLogin();
    const user = userEvent.setup();

    await user.type(screen.getByPlaceholderText("Email"), "alice@example.com ");
    await user.type(screen.getByPlaceholderText("Password"), `${PASSWORD}{Enter}`);

    expect(showCheckEmail).toHaveBeenCalledWith("alice@example.com", "Verify your email first.", PASSWORD);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the other errors below the fields", async () => {
    auth.login.mockRejectedValue(new ApiError("server", { status: 401, code: "InvalidCredentialsError", message: "Wrong password." }));
    renderLogin();
    const user = userEvent.setup();

    await user.type(screen.getByPlaceholderText("Email"), "alice@example.com");
    await user.type(screen.getByPlaceholderText("Password"), `wrong{Enter}`);

    expect((await screen.findByRole("alert")).textContent).toBe("Wrong password.");
    expect(showCheckEmail).not.toHaveBeenCalled();
  });
});

describe("SignUpView", () => {
  const didSignUp = vi.fn();
  const renderSignUp = () =>
    render(
      <WithEmail
        view={(email, setEmail) => <SignUpView email={email} setEmail={setEmail} onBack={() => {}} showLogin={() => {}} didSignUp={didSignUp} />}
      />,
    );

  async function fillIn(user: ReturnType<typeof userEvent.setup>, { username = "alice", repeat = PASSWORD } = {}) {
    await user.type(screen.getByPlaceholderText("Email"), "alice@example.com ");
    await user.type(screen.getByPlaceholderText("Username"), username);
    await user.type(screen.getByPlaceholderText("Password"), PASSWORD);
    await user.type(screen.getByPlaceholderText("Repeat password"), repeat);
  }

  it("creates the account once the form is valid and both documents are accepted", async () => {
    auth.signUp.mockResolvedValue("Check your inbox.");
    renderSignUp();
    const user = userEvent.setup();
    const submit = screen.getByRole("button", { name: "Create account" }) as HTMLButtonElement;

    await fillIn(user);
    expect(submit.disabled).toBe(true);
    await user.click(screen.getByRole("checkbox", { name: "I'm at least 16 years old and accept the Terms of Use" }));
    expect(submit.disabled).toBe(true);
    await user.click(screen.getByRole("checkbox", { name: "I accept the Privacy Policy" }));
    await user.click(submit);

    expect(auth.signUp).toHaveBeenCalledWith("alice@example.com", PASSWORD, "alice", {
      acceptedTos: true,
      acceptedPrivacy: true,
    });
    expect(didSignUp).toHaveBeenCalledWith("alice@example.com", "Check your inbox.", PASSWORD);
  });

  it("explains what is wrong with the username and ticks off the rules the password meets", async () => {
    renderSignUp();
    const user = userEvent.setup();

    await fillIn(user, { username: "al", repeat: "Other-Passw0rd" });

    expect(screen.getByText("Between 3 and 20 characters.")).toBeTruthy();
    const rules = screen.getAllByRole("listitem").map((rule) => rule.textContent);
    expect(rules).toEqual([
      "8 to 50 characters, met",
      "Two of: lowercase, uppercase, digits, symbols, met",
      "Passwords match, not met",
    ]);
  });

  it("shows the error of the server", async () => {
    auth.signUp.mockRejectedValue(new ApiError("server", { status: 409, code: "UsernameTakenError", message: "This username is taken." }));
    renderSignUp();
    const user = userEvent.setup();

    await fillIn(user);
    await user.click(screen.getByRole("checkbox", { name: "I'm at least 16 years old and accept the Terms of Use" }));
    await user.click(screen.getByRole("checkbox", { name: "I accept the Privacy Policy" }));
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("This username is taken.")).toBeTruthy();
    expect(didSignUp).not.toHaveBeenCalled();
  });
});

describe("CheckEmailView", () => {
  const renderCheckEmail = () =>
    render(
      <CheckEmailView email="alice@example.com" password={PASSWORD} message="" onBack={() => {}} showLogin={() => {}} />,
    );
  const notVerified = () =>
    new ApiError("server", { status: 403, code: "EmailVerificationError", message: "Verify your email first." });

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function waitOneInterval() {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(VERIFIED_LOGIN_INTERVAL_MS);
    });
  }

  it("logs in by itself until the email is verified", async () => {
    auth.login.mockRejectedValueOnce(notVerified()).mockResolvedValueOnce(undefined);
    renderCheckEmail();

    await waitOneInterval();
    await waitOneInterval();
    await waitOneInterval();

    expect(auth.login).toHaveBeenCalledTimes(2);
    expect(auth.login).toHaveBeenCalledWith("alice@example.com", PASSWORD);
  });

  it("tries again when the page is shown again", async () => {
    auth.login.mockRejectedValue(notVerified());
    renderCheckEmail();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6_000);
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(auth.login).toHaveBeenCalledTimes(1);
  });

  it("stops after a wrong password, so the account isn't locked", async () => {
    auth.login.mockRejectedValue(new ApiError("unauthorized", { message: "Invalid email or password." }));
    renderCheckEmail();

    await waitOneInterval();
    await waitOneInterval();

    expect(auth.login).toHaveBeenCalledTimes(1);
  });

  /** Like pasting the code into the field */
  const enterCode = async (text: string) => {
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: "6-digit code from the email" });
    await act(async () => {
      fireEvent.change(field, { target: { value: text } });
    });
    return field;
  };

  it("verifies with the code once all its digits are typed", async () => {
    auth.verifyEmailCode.mockResolvedValue({ message: "Welcome", loggedIn: true });
    renderCheckEmail();

    const field = await enterCode("12 3-45a6");

    expect(field.value).toBe("123456");
    expect(auth.verifyEmailCode).toHaveBeenCalledTimes(1);
    expect(auth.verifyEmailCode).toHaveBeenCalledWith("alice@example.com", "123456");
  });

  it("shows a wrong code and sends the corrected one", async () => {
    auth.verifyEmailCode
      .mockRejectedValueOnce(new ApiError("unauthorized", { message: "This code is invalid." }))
      .mockResolvedValueOnce({ message: "Email verified successfully!", loggedIn: false });
    renderCheckEmail();

    await enterCode("111111");
    expect(screen.getByRole("alert").textContent).toBe("This code is invalid.");

    await enterCode("12345");
    expect(screen.queryByRole("alert")).toBeNull();
    await enterCode("123456");

    expect(auth.verifyEmailCode).toHaveBeenLastCalledWith("alice@example.com", "123456");
    expect(screen.getByRole("status").textContent).toBe("Email verified successfully!");
  });
});

describe("VerifyEmailView", () => {
  it("verifies with the button and opens the app once the new account is logged in", async () => {
    navigation.search = "user_id=42&token=abc";
    auth.verifyEmail.mockResolvedValue({ message: "Welcome", loggedIn: true });
    render(<VerifyEmailView />);

    // Not when the page opens: email link scanners open the links too
    expect(auth.verifyEmail).not.toHaveBeenCalled();
    await userEvent.setup().click(screen.getByRole("button", { name: "Verify email" }));

    expect(auth.verifyEmail).toHaveBeenCalledWith(42, "abc");
    expect(navigation.replace).toHaveBeenCalledWith("/home");
  });

  it("shows the message if nobody was logged in, e.g. for a confirmed email change", async () => {
    navigation.search = "user_id=42&token=abc";
    auth.verifyEmail.mockResolvedValue({ message: "Your new email is confirmed.", loggedIn: false });
    render(<VerifyEmailView />);

    await userEvent.setup().click(screen.getByRole("button", { name: "Verify email" }));

    expect(screen.getByRole("status").textContent).toBe("Your new email is confirmed.");
    expect(screen.getByRole("button", { name: "Go to log in" })).toBeTruthy();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("explains an incomplete link and an expired one", async () => {
    navigation.search = "token=abc";
    const { unmount } = render(<VerifyEmailView />);
    expect(screen.getByRole("alert").textContent).toContain("This link is incomplete.");
    unmount();

    navigation.search = "user_id=42&token=abc";
    auth.verifyEmail.mockRejectedValue(
      new ApiError("server", { status: 403, code: "EmailVerificationError", message: "This verification link has expired." }),
    );
    render(<VerifyEmailView />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Verify email" }));

    expect((await screen.findByRole("alert")).textContent).toBe("This verification link has expired.");
  });
});

describe("ResetPasswordView", () => {
  it("sets the new password once it meets the rules and is repeated", async () => {
    navigation.search = "token=abc";
    auth.resetPassword.mockResolvedValue("Your password has been changed.");
    render(<ResetPasswordView />);
    const user = userEvent.setup();
    const submit = screen.getByRole("button", { name: "Set new password" }) as HTMLButtonElement;

    await user.type(screen.getByPlaceholderText("New password"), PASSWORD);
    expect(submit.disabled).toBe(true);
    await user.type(screen.getByPlaceholderText("Repeat new password"), PASSWORD);
    await user.click(submit);

    expect(auth.resetPassword).toHaveBeenCalledWith("abc", PASSWORD);
    expect(screen.getByRole("status").textContent).toBe("Your password has been changed.");
    await user.click(screen.getByRole("button", { name: "Go to log in" }));
    expect(navigation.replace).toHaveBeenCalledWith("/auth");
  });

  it("shows the error of an expired link", async () => {
    navigation.search = "token=abc";
    auth.resetPassword.mockRejectedValue(new ApiError("unauthorized", { message: "This password reset link is invalid." }));
    render(<ResetPasswordView />);
    const user = userEvent.setup();

    await user.type(screen.getByPlaceholderText("New password"), PASSWORD);
    await user.type(screen.getByPlaceholderText("Repeat new password"), `${PASSWORD}{Enter}`);

    expect((await screen.findByRole("alert")).textContent).toBe("This password reset link is invalid.");
  });
});
