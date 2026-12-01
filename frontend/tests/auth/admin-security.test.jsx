import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import AdminSecurity from "@/app/admin/settings/security/page";
import { validateAdminPassword } from "@/lib/auth/admin-password";

vi.mock("@/lib/auth/use-access-gate", () => ({
  useAccessGate: () => true,
}));

vi.mock("@/lib/auth/auth-provider", () => ({
  useAuth: () => ({
    profile: { mustChangePassword: false },
    refresh: vi.fn(),
  }),
}));

vi.mock("@/components/navigation/provider", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  useNavigation: () => ({ navigate: vi.fn(), pending: false }),
}));

vi.mock("@/lib/config/environment", () => ({
  isApiMode: true,
}));

describe("Admin Account Security password policy and Show/Hide toggles", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("validates accepted and rejected passwords consistently with backend policy", () => {
    expect(validateAdminPassword("Admin@123")).toBeNull();
    expect(validateAdminPassword("Hello#12")).toBeNull();
    expect(validateAdminPassword("UPPER@12")).toMatch(/lowercase/i);

    expect(validateAdminPassword("admin@123")).toMatch(/uppercase/i);
    expect(validateAdminPassword("Admin123")).toMatch(/special character/i);
    expect(validateAdminPassword("Admin@abc")).toMatch(/number/i);
    expect(validateAdminPassword("Ab@123")).toMatch(/8-128/i);
  });

  it("hides all 3 password fields by default, toggles each independently, and preserves values", () => {
    render(<AdminSecurity />);

    const currentInput = screen.getByLabelText("Current Password");
    const newInput = screen.getByLabelText("New Password");
    const confirmInput = screen.getByLabelText("Confirm New Password");

    expect(currentInput.type).toBe("password");
    expect(newInput.type).toBe("password");
    expect(confirmInput.type).toBe("password");

    fireEvent.change(newInput, { target: { value: "Admin@123" } });

    fireEvent.click(screen.getByRole("button", { name: "Show New Password" }));
    expect(newInput.type).toBe("text");
    expect(newInput.value).toBe("Admin@123");
    expect(currentInput.type).toBe("password");
    expect(confirmInput.type).toBe("password");

    fireEvent.click(screen.getByRole("button", { name: "Hide New Password" }));
    expect(newInput.type).toBe("password");
    expect(newInput.value).toBe("Admin@123");
  });
});
