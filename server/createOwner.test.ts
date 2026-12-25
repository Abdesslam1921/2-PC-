import { describe, expect, it, vi } from "vitest";
import {
  CreateOwnerError,
  deriveStoreSlug,
  parseCreateOwnerArgs,
  resolveCreateOwnerInput,
  runCreateOwner,
  validateOwnerPassword,
  validateOwnerStoreSlug,
} from "./createOwner";

function baseDeps(overrides: Partial<Parameters<typeof runCreateOwner>[1]> = {}) {
  const logs: string[] = [];
  const deps = {
    countExisting: vi.fn(async () => ({ users: 0, stores: 0 })),
    hashPassword: vi.fn(async (_password: string) => "$2b$10$mockedhashvalueonly"),
    insertOwner: vi.fn(async (input: { openId: string; name: string; email: string; passwordHash: string }) => ({
      id: 11,
      ...input,
    })),
    createStore: vi.fn(async (input: { ownerId: number; name: string; slug: string }) => ({
      id: 22,
      slug: input.slug,
      name: input.name,
    })),
    deleteOwnerOnFailure: vi.fn(async () => undefined),
    generatorOpenId: () => "owner_test_open_id",
    log: (line: string) => logs.push(line),
    ...overrides,
  };
  return { deps, logs };
}

describe("create-owner args and validation", () => {
  it("defaults to dry-run and parses all options", () => {
    const options = parseCreateOwnerArgs([
      "--email",
      "Owner@Example.com",
      "--name",
      "Owner Name",
      "--store-name",
      "My Store",
      "--slug=my-store",
    ]);
    expect(options.apply).toBe(false);
    expect(options.email).toBe("Owner@Example.com");
    expect(options.name).toBe("Owner Name");
    expect(options.storeName).toBe("My Store");
    expect(options.slug).toBe("my-store");
  });

  it("requires explicit --apply and supports --password-stdin", () => {
    const options = parseCreateOwnerArgs([
      "--email=owner@example.com",
      "--apply",
      "--password-stdin",
    ]);
    expect(options.apply).toBe(true);
    expect(options.passwordStdin).toBe(true);
  });

  it("rejects unknown flags and missing values", () => {
    expect(() => parseCreateOwnerArgs(["--password", "secret"])).toThrow(
      CreateOwnerError
    );
    expect(() => parseCreateOwnerArgs(["--email"])).toThrow(CreateOwnerError);
  });

  it("derives a safe slug from email and rejects reserved slugs", () => {
    expect(deriveStoreSlug("Owner.Name+tag@example.com")).toBe(
      "owner-name-tag"
    );
    expect(validateOwnerStoreSlug("store-1")).toContain("محجوز");
    expect(validateOwnerStoreSlug("Bad Slug")).not.toBeNull();
    expect(validateOwnerStoreSlug("my-store")).toBeNull();
  });

  it("resolves and validates input", () => {
    const resolved = resolveCreateOwnerInput({
      email: " OWNER@EXAMPLE.COM ",
      name: null,
      storeName: null,
      slug: null,
      apply: true,
      passwordStdin: false,
      help: false,
    });
    expect(resolved).toEqual({
      email: "owner@example.com",
      name: "مالك المتجر",
      storeName: "متجري",
      slug: "owner",
    });
    expect(validateOwnerPassword("short")).toContain("8");
    expect(validateOwnerPassword("long-enough-password")).toBeNull();
  });
});

describe("runCreateOwner", () => {
  it("dry-run reads nothing but counts and writes nothing", async () => {
    const { deps, logs } = baseDeps();
    const result = await runCreateOwner(
      {
        options: parseCreateOwnerArgs(["--email", "owner@example.com"]),
        password: "super-secret-password",
      },
      deps
    );
    expect(result).toEqual({
      applied: false,
      userId: null,
      storeId: null,
      storeSlug: null,
    });
    expect(deps.insertOwner).not.toHaveBeenCalled();
    expect(deps.createStore).not.toHaveBeenCalled();
    expect(deps.hashPassword).not.toHaveBeenCalled();
    expect(logs.join("\n")).toContain("dry-run");
    expect(logs.join("\n")).not.toContain("super-secret-password");
  });

  it("refuses a non-empty database without writing", async () => {
    const { deps } = baseDeps({
      countExisting: vi.fn(async () => ({ users: 1, stores: 0 })),
    });
    await expect(
      runCreateOwner(
        {
          options: parseCreateOwnerArgs([
            "--email",
            "owner@example.com",
            "--apply",
          ]),
          password: "super-secret-password",
        },
        deps
      )
    ).rejects.toThrow(/ليست فارغة/);
    expect(deps.hashPassword).not.toHaveBeenCalled();
    expect(deps.insertOwner).not.toHaveBeenCalled();
    expect(deps.createStore).not.toHaveBeenCalled();
  });

  it("apply creates the owner with a password hash and its store, never logging the password", async () => {
    const { deps, logs } = baseDeps();
    const password = "super-secret-password";
    const result = await runCreateOwner(
      {
        options: parseCreateOwnerArgs([
          "--email",
          "OWNER@EXAMPLE.COM",
          "--apply",
        ]),
        password,
      },
      deps
    );
    expect(result).toEqual({
      applied: true,
      userId: 11,
      storeId: 22,
      storeSlug: "owner",
    });
    expect(deps.hashPassword).toHaveBeenCalledWith(password);
    expect(deps.insertOwner).toHaveBeenCalledWith({
      openId: "owner_test_open_id",
      name: "مالك المتجر",
      email: "owner@example.com",
      passwordHash: "$2b$10$mockedhashvalueonly",
    });
    expect(JSON.stringify(deps.insertOwner.mock.calls)).not.toContain(
      password
    );
    expect(deps.createStore).toHaveBeenCalledWith({
      ownerId: 11,
      name: "متجري",
      slug: "owner",
    });
    expect(logs.join("\n")).not.toContain(password);
    expect(logs.join("\n")).not.toContain("$2b$10$mockedhashvalueonly");
  });

  it("apply requires a valid password", async () => {
    const { deps } = baseDeps();
    await expect(
      runCreateOwner(
        {
          options: parseCreateOwnerArgs([
            "--email",
            "owner@example.com",
            "--apply",
          ]),
          password: null,
        },
        deps
      )
    ).rejects.toThrow(CreateOwnerError);
    expect(deps.insertOwner).not.toHaveBeenCalled();
  });

  it("rolls back the new owner when store creation fails", async () => {
    const { deps } = baseDeps({
      createStore: vi.fn(async () => {
        throw new Error("store insert failed");
      }),
    });
    await expect(
      runCreateOwner(
        {
          options: parseCreateOwnerArgs([
            "--email",
            "owner@example.com",
            "--apply",
          ]),
          password: "super-secret-password",
        },
        deps
      )
    ).rejects.toThrow(/تعذّر إنشاء المتجر/);
    expect(deps.deleteOwnerOnFailure).toHaveBeenCalledWith(11);
  });
});
