import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  storefrontAuditLogs,
  storefrontDrafts,
  storefrontVersions,
  stores,
} from "../drizzle/schema";
import {
  ensureDefaultStorefront,
  type StorefrontDb,
} from "./storefrontDb";

const INSERT_STORES =
  /(?:\.insert\(\s*stores\s*\)|INSERT\s+INTO\s+[`"']?stores\b)/i;
const SOURCE_DIRS = ["server", "shared", "client", "scripts", "drizzle"];
const SOURCE_EXT = /\.(ts|tsx|mjs|cjs|js|sql)$/;
const SKIP = /(^|\/)(node_modules|\.git|\.kilo|dist|file_storage)(\/|$)/;

function collectSourceFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(process.cwd(), full).replace(/\\/g, "/");
    if (SKIP.test(rel)) continue;
    if (entry.isDirectory()) collectSourceFiles(full, out);
    else if (SOURCE_EXT.test(entry.name) && !/\.test\.[a-z]+$/.test(entry.name)) {
      out.push(rel);
    }
  }
  return out;
}

describe("single store-insert path contract", () => {
  it("only server/storeCreation.ts may insert into stores", () => {
    const hits: string[] = [];
    for (const dir of SOURCE_DIRS) {
      for (const file of collectSourceFiles(path.join(process.cwd(), dir))) {
        const source = fs.readFileSync(path.join(process.cwd(), file), "utf8");
        if (INSERT_STORES.test(source)) hits.push(file);
      }
    }
    expect(hits).toEqual(["server/storeCreation.ts"]);
  });

  it("creation helper bootstraps published/draft storefronts, and only stores.create uses it", () => {
    const creation = fs.readFileSync("server/storeCreation.ts", "utf8");
    expect(creation).toContain("ensureDefaultStorefront(");
    expect(creation).toContain("ensureDraftStorefront(");
    expect(creation).toContain("db.transaction");

    const router = fs.readFileSync("server/routers/stores.ts", "utf8");
    expect(router).toContain("createStoreWithDefaultStorefront(");
    expect(router).not.toMatch(INSERT_STORES);

    const core = fs.readFileSync("server/_core/stores.ts", "utf8");
    expect(core).not.toContain("createStoreWithDefaultStorefront(");
    expect(core).not.toContain("createDefaultStoreForOwner");
    expect(core).not.toMatch(INSERT_STORES);
  });
});

type FakeState = {
  store: { id: number; ownerId: number; storeStatus?: string };
  drafts: Array<{ concurrencyVersion: number; configJson: string }>;
  versions: Array<{
    versionNumber: number;
    snapshotJson: string;
    note: string | null;
    sourceDraftVersion: number | null;
    publishedBy: number;
  }>;
  audits: Array<{
    action: string;
    metadataJson: string | null;
    actorId: number;
    toVersion: number | null;
  }>;
  insertCount: number;
};

function makeEnsureDb(state: FakeState) {
  const db = {
    select: () => ({
      from: (table: unknown) => {
        const resultFor = (fields?: Record<string, unknown>) => {
          if (table === stores) {
            return [
              {
                id: state.store.id,
                ownerId: state.store.ownerId,
                storeStatus: state.store.storeStatus,
              },
            ];
          }
          if (table === storefrontVersions) {
            const sorted = [...state.versions].sort(
              (a, b) => b.versionNumber - a.versionNumber
            );
            return sorted.length
              ? [{ versionNumber: sorted[0].versionNumber }]
              : [];
          }
          if (table === storefrontDrafts) {
            return state.drafts.length
              ? [{ concurrencyVersion: state.drafts[0].concurrencyVersion }]
              : [];
          }
          void fields;
          return [];
        };
        const chain = (fields?: Record<string, unknown>) => ({
          limit: async () => resultFor(fields),
          orderBy: () => ({ limit: async () => resultFor(fields) }),
        });
        return {
          where: () => chain(),
          orderBy: () => ({ limit: async () => [] }),
        };
      },
    }),
    insert: (table: unknown) => ({
      values: async (values: Record<string, unknown>) => {
        state.insertCount += 1;
        if (table === storefrontDrafts) {
          state.drafts.push({
            concurrencyVersion: Number(values.concurrencyVersion),
            configJson: String(values.configJson),
          });
        } else if (table === storefrontVersions) {
          state.versions.push({
            versionNumber: Number(values.versionNumber),
            snapshotJson: String(values.snapshotJson),
            note: (values.note as string | null) ?? null,
            sourceDraftVersion: (values.sourceDraftVersion as number | null) ?? null,
            publishedBy: Number(values.publishedBy),
          });
        } else if (table === storefrontAuditLogs) {
          state.audits.push({
            action: String(values.action),
            metadataJson: (values.metadataJson as string | null) ?? null,
            actorId: Number(values.actorId),
            toVersion: (values.toVersion as number | null) ?? null,
          });
        }
        return [{ insertId: 1 }];
      },
    }),
  };
  return { db: db as unknown as StorefrontDb, state };
}

const baseState = (): FakeState => ({
  store: { id: 7, ownerId: 5 },
  drafts: [],
  versions: [],
  audits: [],
  insertCount: 0,
});

const duplicateKeyError = () =>
  Object.assign(new Error("Duplicate entry"), {
    code: "ER_DUP_ENTRY",
    errno: 1062,
  });

/**
 * Async shared-state executor that enforces the real unique constraints
 * (draft storeId, version storeId+versionNumber) and yields between queries so
 * concurrent ensureDefaultStorefront calls actually interleave.
 */
function makeConcurrentEnsureDb(state: FakeState) {
  const writes = {
    insertCalls: 0,
    draftInserts: 0,
    versionInserts: 0,
    auditInserts: 0,
  };
  const yieldToPeers = () => new Promise<void>(resolve => setTimeout(resolve, 0));

  const rowsFor = (table: unknown): Record<string, unknown>[] => {
    if (table === stores) {
      return [{ id: state.store.id, ownerId: state.store.ownerId }];
    }
    if (table === storefrontVersions) {
      const sorted = [...state.versions].sort(
        (a, b) => b.versionNumber - a.versionNumber
      );
      return sorted.length ? [{ versionNumber: sorted[0].versionNumber }] : [];
    }
    if (table === storefrontDrafts) {
      return state.drafts.length ? [{ ...state.drafts[0] }] : [];
    }
    return [];
  };

  const db = {
    select: () => ({
      from: (table: unknown) => ({
        where: () => ({
          limit: async () => {
            await yieldToPeers();
            return rowsFor(table);
          },
          orderBy: () => ({
            limit: async () => {
              await yieldToPeers();
              return rowsFor(table);
            },
          }),
        }),
      }),
    }),
    insert: (table: unknown) => ({
      values: async (values: Record<string, unknown>) => {
        writes.insertCalls += 1;
        await yieldToPeers();
        if (table === storefrontDrafts) {
          if (state.drafts.length) throw duplicateKeyError();
          writes.draftInserts += 1;
          state.drafts.push({
            concurrencyVersion: Number(values.concurrencyVersion),
            configJson: String(values.configJson),
          });
        } else if (table === storefrontVersions) {
          if (
            state.versions.some(
              version => version.versionNumber === Number(values.versionNumber)
            )
          ) {
            throw duplicateKeyError();
          }
          writes.versionInserts += 1;
          state.versions.push({
            versionNumber: Number(values.versionNumber),
            snapshotJson: String(values.snapshotJson),
            note: (values.note as string | null) ?? null,
            sourceDraftVersion:
              (values.sourceDraftVersion as number | null) ?? null,
            publishedBy: Number(values.publishedBy),
          });
        } else if (table === storefrontAuditLogs) {
          writes.auditInserts += 1;
          state.audits.push({
            action: String(values.action),
            metadataJson: (values.metadataJson as string | null) ?? null,
            actorId: Number(values.actorId),
            toVersion: (values.toVersion as number | null) ?? null,
          });
        }
        return [{ insertId: 1 }];
      },
    }),
  };
  return { db: db as unknown as StorefrontDb, writes };
}

describe("ensureDefaultStorefront (idempotent bootstrap / self-heal)", () => {
  it("never auto-publishes a draft store", async () => {
    const state = baseState();
    state.store.storeStatus = "draft";
    const { db } = makeEnsureDb(state);
    const result = await ensureDefaultStorefront(7, {
      executor: db,
      source: "self_heal",
    });
    expect(result.created).toBe(false);
    expect(result.versionNumber).toBeNull();
    expect(state.insertCount).toBe(0);
    expect(state.versions).toHaveLength(0);
    expect(state.drafts).toHaveLength(0);
  });

  it("seeds draft v1 + published Modern v1 + one publish audit row", async () => {
    const state = baseState();
    const { db } = makeEnsureDb(state);
    const result = await ensureDefaultStorefront(7, {
      executor: db,
      source: "store_creation",
    });
    expect(result.created).toBe(true);
    expect(result.versionNumber).toBe(1);
    expect(result.draftCreated).toBe(true);
    expect(state.drafts).toHaveLength(1);
    expect(state.drafts[0].concurrencyVersion).toBe(1);
    expect(state.versions).toHaveLength(1);
    expect(state.versions[0].versionNumber).toBe(1);
    expect(JSON.parse(state.versions[0].snapshotJson).templateKey).toBe("modern");
    expect(state.audits).toHaveLength(1);
    expect(state.audits[0].action).toBe("publish");
    const meta = JSON.parse(state.audits[0].metadataJson ?? "{}");
    expect(meta.source).toBe("store_creation");
    expect(meta.bootstrap).toBe(true);
    expect(meta.templateKey).toBe("modern");
  });

  it("is idempotent: a second call writes nothing", async () => {
    const state = baseState();
    const { db } = makeEnsureDb(state);
    await ensureDefaultStorefront(7, { executor: db, source: "store_creation" });
    const before = state.insertCount;
    const second = await ensureDefaultStorefront(7, {
      executor: db,
      source: "self_heal",
    });
    expect(second.created).toBe(false);
    expect(second.versionNumber).toBe(1);
    expect(state.insertCount).toBe(before);
    expect(state.audits).toHaveLength(1);
  });

  it("self-heals an anomalous store (has draft, no version) without overwriting the draft", async () => {
    const state = baseState();
    state.drafts.push({ concurrencyVersion: 3, configJson: "KEEP-DRAFT" });
    const { db } = makeEnsureDb(state);
    const result = await ensureDefaultStorefront(7, {
      executor: db,
      source: "self_heal",
      actorId: 5,
    });
    expect(result.created).toBe(true);
    expect(result.draftCreated).toBe(false);
    expect(result.note).toBe("self-heal:modern");
    expect(state.drafts).toHaveLength(1);
    expect(state.drafts[0].configJson).toBe("KEEP-DRAFT");
    expect(state.drafts[0].concurrencyVersion).toBe(3);
    expect(state.versions).toHaveLength(1);
    expect(JSON.parse(state.audits[0].metadataJson ?? "{}").hadExistingDraft).toBe(
      true
    );
  });

  it("never touches a store that already has a published version", async () => {
    const state = baseState();
    state.versions.push({
      versionNumber: 41,
      snapshotJson: '{"templateKey":"bold"}',
      note: null,
      sourceDraftVersion: null,
      publishedBy: 5,
    });
    const { db } = makeEnsureDb(state);
    const result = await ensureDefaultStorefront(7, { executor: db });
    expect(result.created).toBe(false);
    expect(result.versionNumber).toBe(41);
    expect(state.insertCount).toBe(0);
  });

  it("10 concurrent calls on a store without a version produce one version + one draft with no errors, and a later call writes nothing", async () => {
    const state = baseState();
    const { db, writes } = makeConcurrentEnsureDb(state);

    const settled = await Promise.allSettled(
      Array.from({ length: 10 }, () =>
        ensureDefaultStorefront(7, {
          executor: db,
          source: "self_heal",
          actorId: 5,
        })
      )
    );

    expect(settled.every(result => result.status === "fulfilled")).toBe(true);
    const results = settled
      .filter(
        (result): result is PromiseFulfilledResult<
          Awaited<ReturnType<typeof ensureDefaultStorefront>>
        > => result.status === "fulfilled"
      )
      .map(result => result.value);

    expect(results).toHaveLength(10);
    expect(results.filter(result => result.created)).toHaveLength(1);
    expect(results.filter(result => result.draftCreated)).toHaveLength(1);
    expect(results.every(result => result.versionNumber === 1)).toBe(true);
    expect(state.versions).toHaveLength(1);
    expect(state.drafts).toHaveLength(1);
    expect(state.audits).toHaveLength(1);
    expect(writes).toMatchObject({
      draftInserts: 1,
      versionInserts: 1,
      auditInserts: 1,
    });

    const insertCallsBefore = writes.insertCalls;
    const followUp = await ensureDefaultStorefront(7, {
      executor: db,
      source: "self_heal",
    });
    expect(followUp.created).toBe(false);
    expect(followUp.versionNumber).toBe(1);
    expect(writes.insertCalls).toBe(insertCallsBefore);
    expect(state.versions).toHaveLength(1);
    expect(state.drafts).toHaveLength(1);
    expect(state.audits).toHaveLength(1);
  });
});
