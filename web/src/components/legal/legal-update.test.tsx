import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, legalApi, userApi } from "@/lib/api";
import { sessionStore } from "@/lib/auth";
import { makeUserDTO } from "@/test/fixtures";
import { LegalUpdateScreen } from "./LegalUpdateScreen";
import { useLegalUpdate } from "./use-legal-update";

const auth = vi.hoisted(() => ({ logout: vi.fn() }));
vi.mock("@/lib/auth", async (importOriginal) => ({ ...(await importOriginal<object>()), ...auth }));

const OLD = "2026-10-01T10:00:00+00:00";
const NEW = "2026-12-11T10:00:00+00:00";
const DOCUMENTS = { tosUpdatedAt: "2026-11-17T00:00:00+00:00", privacyUpdatedAt: "2026-12-11T00:00:00+00:00" };

/** Like the AppShell */
function App() {
  const { outdated } = useLegalUpdate();
  return outdated ? <LegalUpdateScreen outdated={outdated} /> : <p>The app</p>;
}

function signIn(acceptedTos: string | null, acceptedPrivacy: string | null) {
  const user = makeUserDTO({ id: 5, acceptedTos, acceptedPrivacy });
  sessionStore.set({ status: "signedIn", userId: 5, currentUser: user });
  return user;
}

const submit = () => screen.findByRole("button", { name: "Accept and continue" }) as Promise<HTMLButtonElement>;
const terms = () => screen.queryByRole("checkbox", { name: "I accept the Terms of Use" });
const privacy = () => screen.queryByRole("checkbox", { name: "I accept the Privacy Policy" });

beforeEach(() => {
  vi.restoreAllMocks();
  auth.logout.mockReset();
  vi.spyOn(legalApi, "documents").mockResolvedValue(DOCUMENTS);
  // The server has the same acceptance as the session, unless a test says otherwise
  vi.spyOn(userApi, "me").mockImplementation(async () => sessionStore.get().currentUser!);
});

describe("the first check after the login", () => {
  it("is pending until the documents were checked, so the tutorial waits for them", async () => {
    signIn(null, null);
    let respond!: (documents: typeof DOCUMENTS) => void;
    vi.spyOn(legalApi, "documents").mockReturnValue(new Promise((resolve) => (respond = resolve)));
    const { result } = renderHook(() => useLegalUpdate());

    expect(result.current).toEqual({ outdated: null, isPending: true });
    await act(async () => respond(DOCUMENTS));
    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.outdated).toEqual({ tos: true, privacy: true });
  });

  it("isn't pending anymore when the check failed, so the tutorial shows offline", async () => {
    signIn(null, null);
    vi.spyOn(legalApi, "documents").mockRejectedValue(new ApiError("transport"));
    const { result } = renderHook(() => useLegalUpdate());

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.outdated).toBeNull();
  });

  it("isn't pending while signed out", () => {
    sessionStore.set({ status: "signedOut", userId: null, currentUser: null });
    const { result } = renderHook(() => useLegalUpdate());
    expect(result.current).toEqual({ outdated: null, isPending: false });
  });
});

describe("accepting updated documents", () => {
  it("blocks the app until both documents are accepted", async () => {
    const me = signIn(null, null);
    const accept = vi
      .spyOn(userApi, "acceptLegalDocuments")
      .mockResolvedValue({ ...me, acceptedTos: NEW, acceptedPrivacy: NEW });
    render(<App />);
    const user = userEvent.setup();

    expect((await submit()).disabled).toBe(true);
    expect(screen.queryByText("The app")).toBeNull();
    await user.click(terms()!);
    expect((await submit()).disabled).toBe(true);
    await user.click(privacy()!);
    await user.click(await submit());

    expect(accept).toHaveBeenCalledWith({ acceptedTos: true, acceptedPrivacy: true });
    expect(await screen.findByText("The app")).toBeTruthy();
    expect(sessionStore.get().currentUser).toMatchObject({ acceptedTos: NEW, acceptedPrivacy: NEW });
  });

  it("only asks for the document that changed", async () => {
    const me = signIn("2026-12-01T10:00:00+00:00", "2026-12-01T10:00:00+00:00");
    const accept = vi.spyOn(userApi, "acceptLegalDocuments").mockResolvedValue({ ...me, acceptedPrivacy: NEW });
    render(<App />);
    const user = userEvent.setup();

    await submit();
    expect(terms()).toBeNull();
    await user.click(privacy()!);
    await user.click(await submit());

    expect(accept).toHaveBeenCalledWith({ acceptedTos: false, acceptedPrivacy: true });
    expect(await screen.findByText("The app")).toBeTruthy();
  });

  it("keeps asking if the acceptance couldn't be stored", async () => {
    signIn(NEW, OLD);
    vi.spyOn(userApi, "acceptLegalDocuments").mockRejectedValue(new ApiError("server", { status: 500, message: "Try later." }));
    render(<App />);
    const user = userEvent.setup();

    await submit();
    await user.click(privacy()!);
    await user.click(await submit());

    expect((await screen.findByRole("alert")).textContent).toBe("Try later.");
    expect((await submit()).disabled).toBe(false);
  });

  it("doesn't ask if everything is accepted, offline or signed out", async () => {
    signIn(NEW, NEW);
    const { unmount } = render(<App />);
    await waitFor(() => expect(legalApi.documents).toHaveBeenCalledTimes(1));
    expect(userApi.me).not.toHaveBeenCalled();
    expect(screen.getByText("The app")).toBeTruthy();
    unmount();

    signIn(null, null);
    vi.mocked(legalApi.documents).mockRejectedValue(new ApiError("transport"));
    const offline = render(<App />);
    await waitFor(() => expect(legalApi.documents).toHaveBeenCalledTimes(2));
    expect(screen.getByText("The app")).toBeTruthy();
    offline.unmount();

    sessionStore.set({ status: "signedOut", userId: null, currentUser: null });
    render(<App />);
    expect(legalApi.documents).toHaveBeenCalledTimes(2);
  });

  it("doesn't ask for what was accepted on another device", async () => {
    const me = signIn(OLD, OLD);
    vi.mocked(userApi.me).mockResolvedValue({ ...me, acceptedTos: NEW, acceptedPrivacy: NEW });
    render(<App />);

    await waitFor(() => expect(sessionStore.get().currentUser?.acceptedTos).toBe(NEW));
    expect(screen.getByText("The app")).toBeTruthy();
  });

  it("checks again when the page is shown", async () => {
    signIn("2026-12-12T10:00:00+00:00", "2026-12-12T10:00:00+00:00");
    render(<App />);
    await waitFor(() => expect(legalApi.documents).toHaveBeenCalledTimes(1));

    vi.mocked(legalApi.documents).mockResolvedValue({ ...DOCUMENTS, tosUpdatedAt: "2027-01-15T00:00:00+00:00" });
    act(() => void document.dispatchEvent(new Event("visibilitychange")));

    await submit();
    expect(terms()).toBeTruthy();
    expect(privacy()).toBeNull();
  });

  it("logs out, and warns about changes that aren't uploaded first", async () => {
    signIn(null, null);
    auth.logout.mockResolvedValueOnce({ loggedOut: false, reason: "unpushedChanges" }).mockResolvedValue({ loggedOut: true });
    render(<App />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Log out" }));
    expect(auth.logout).toHaveBeenLastCalledWith({ force: false });
    expect(await screen.findByText(/could not be uploaded/)).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Log out anyway" }));
    expect(auth.logout).toHaveBeenLastCalledWith({ force: true });
  });
});
