/**
 * Staff sign in the way the admin chose, not always by email.
 *
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { MaintenanceStatus } from "./useMaintenance";

const post = vi.fn();
let loginMethod = "email";

vi.mock("../../lib/api", () => ({ api: { post: (...a: unknown[]) => post(...a), get: vi.fn() } }));
vi.mock("../../hooks/useAuth", () => ({ applyLogin: vi.fn() }));
vi.mock("../../hooks/useSiteConfig", () => ({ useSiteConfig: () => ({ data: { siteName: "X", auth: { loginMethod } } }) }));
vi.mock("../../components/SiteLogo", () => ({ SiteLogo: () => null }));
vi.mock("react-i18next", async (original) => ({
  ...(await original<typeof import("react-i18next")>()),
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: "en", resolvedLanguage: "en" } }),
}));

const status = {
  enabled: true, title: "", message: "", eta: null, countdown: false, autoRefresh: false, background: "solid",
  progress: { mode: "hidden", label: "", percent: 0, steps: [], currentStep: 0 },
  services: [], links: [], staffLink: true, allowedGroups: [],
} as unknown as MaintenanceStatus;

async function open() {
  const { MaintenancePage } = await import("./MaintenancePage");
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MaintenancePage status={status} blocked={false} onSignedIn={() => {}} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "maintenance.staffSignIn" }));
}

describe("staff sign-in", () => {
  beforeEach(() => { post.mockReset(); post.mockResolvedValue({ requiresPin: true }); });
  afterEach(cleanup);

  it.each([
    ["email", "maintenance.email", "email"],
    ["username", "maintenance.username", "text"],
    ["either", "maintenance.identifier", "text"],
  ])("with login method %s asks for the right thing", async (method, label, type) => {
    loginMethod = method;
    await open();
    const input = screen.getByLabelText(label) as HTMLInputElement;
    expect(input.type).toBe(type);
    expect(input.placeholder).toBe(label);
  });

  it("sends a username as the identifier", async () => {
    loginMethod = "username";
    await open();
    fireEvent.change(screen.getByLabelText("maintenance.username"), { target: { value: "gandalf" } });
    fireEvent.change(screen.getByLabelText("maintenance.password"), { target: { value: "secret" } });
    fireEvent.submit(screen.getByLabelText("maintenance.username").closest("form")!);
    await waitFor(() => expect(post).toHaveBeenCalledWith("/auth/login", { identifier: "gandalf", password: "secret" }));
  });
});
