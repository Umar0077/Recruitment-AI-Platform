import { checkPassword } from "../../src/modules/auth/admin-auth.service";

describe("Admin password security policy (8–128 chars, >=1 uppercase, >=1 number, >=1 special)", () => {
  it.each(["Admin@123", "Hello#12", "A1!bcdef"])(
    "accepts valid password %s",
    (validPassword) => {
      expect(() => checkPassword(validPassword)).not.toThrow();
    },
  );

  it.each([
    ["admin@123", "no uppercase"],
    ["UPPER@123", "no lowercase"],
    ["Admin123", "no special character"],
    ["Admin@abc", "no number"],
    ["Ab@123", "too short (<8 chars)"],
    [`A1!${"x".repeat(126)}`, "too long (>128 chars)"],
  ])("rejects invalid password %s (%s)", (badPassword) => {
    expect(() => checkPassword(badPassword)).toThrow();
  });

  it("does not trim leading/trailing whitespace when validating", () => {
    // 7 non-space chars + 1 trailing space = 8 chars total with special char, uppercase, digit -> valid as-is if not trimmed;
    // conversely, 7 chars total is still rejected.
    expect(() => checkPassword("Ab@123 ")).toThrow();
    expect(() => checkPassword("Admin@12 ")).not.toThrow();
  });
});
