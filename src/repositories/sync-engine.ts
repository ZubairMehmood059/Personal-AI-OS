/**
 * Repository-level sync engine.
 *
 * The mobile UI keeps its optimistic Zustand store, but when a real backend
 * session is active every mutation is diffed against the previous store state
 * and persisted through the typed repository actions. Mutations are applied
 * sequentially so temporary client ids are replaced by server ids before any
 * follow-up update/delete runs.
 *
 * Hydration (server -> store) is applied directly through `setState`, so it is
 * never mistaken for a local mutation.
 */

import { ApiError, getErrorMessage, isApiError } from '@/api/errors';
import { useSyncStore } from '@/state/sync-store';

export interface SyncCollection {
  /** Unique key across all modules, e.g. `finance.accounts`. */
  key: string;
  /** Workspace store state key that holds the entity array. */
  stateKey: string;
  /** Selects the raw DTO array from the module snapshot response. */
  select: (snapshot: any) => any[];
  /** Maps a backend DTO to the mobile entity shape. */
  mapServer: (dto: any, local?: any, state?: any) => any;
  /** Client-side stable key for an entity. Defaults to `item.id`. */
  keyOf?: (item: any) => string;
  /** Fingerprint used for change detection. Defaults to JSON.stringify(item). */
  fingerprint?: (item: any) => string;
  /** Server id for a DTO when it differs from the client key (e.g. course code). */
  serverKeyOf?: (dto: any) => string;
  create?: (item: any) => Promise<any>;
  update?: (serverId: string, item: any) => Promise<any>;
  remove?: (serverId: string) => Promise<void>;
}

export interface SyncModule {
  id: string;
  fetchSnapshot: () => Promise<any>;
  collections: SyncCollection[];
  /** Optional additional state values derived from the same snapshot. */
  extraHydratePatch?: (snapshot: any, state: any) => Record<string, any>;
}

interface SyncStoreAccess {
  getState: () => Record<string, any>;
  setState: (patch: Record<string, any> | ((state: any) => Record<string, any>)) => void;
  reset: () => void;
}

type Op =
  | { type: 'create'; collection: SyncCollection; key: string }
  | { type: 'update'; collection: SyncCollection; key: string }
  | { type: 'remove'; collection: SyncCollection; key: string };

let storeAccess: SyncStoreAccess | null = null;
let modules: SyncModule[] = [];
let enabledPredicate: () => boolean = () => false;
let activeUserId: string | null = null;
let hydratedUserId: string | null = null;
let hydratePromise: Promise<void> | null = null;
let queue: Promise<void> = Promise.resolve();
let pendingOps = 0;
let needsReconcile = false;
let reconcileScheduled = false;

const serverKeys = new Map<string, string>();
const tempKeys = new Map<string, string>();
const skippedCreates = new Set<string>();

const EPHEMERAL_ERROR_CODES = new Set(['SESSION_EXPIRED']);

function pairKey(collectionKey: string, key: string): string {
  return `${collectionKey}::${key}`;
}

function keyOf(collection: SyncCollection, item: any): string {
  if (collection.keyOf) return collection.keyOf(item);
  return String(item?.id ?? '');
}

function fingerprintOf(collection: SyncCollection, item: any): string {
  if (collection.fingerprint) return collection.fingerprint(item);
  return JSON.stringify(item);
}

function collectionForStateKey(stateKey: string): SyncCollection | null {
  for (const module of modules) {
    for (const collection of module.collections) {
      if (collection.stateKey === stateKey) return collection;
    }
  }
  return null;
}

function resolveLocalKey(collectionKey: string, key: string): string {
  return tempKeys.get(pairKey(collectionKey, key)) ?? key;
}

function resolveServerId(collection: SyncCollection, localKey: string): string {
  return serverKeys.get(pairKey(collection.key, localKey)) ?? localKey;
}

/* ------------------------------------------------------------------------- */
/* Public configuration                                                       */
/* ------------------------------------------------------------------------- */

export function configureSyncEngine(options: {
  store: SyncStoreAccess;
  isEnabled: () => boolean;
}): void {
  storeAccess = options.store;
  enabledPredicate = options.isEnabled;
}

export function registerSyncModules(next: SyncModule[]): void {
  modules = next;
}

export function isBackendSyncEnabled(): boolean {
  return Boolean(enabledPredicate());
}

export function isBackendHydrated(): boolean {
  return Boolean(activeUserId && hydratedUserId === activeUserId);
}

/* ------------------------------------------------------------------------- */
/* Hydration: server -> store                                                 */
/* ------------------------------------------------------------------------- */

export async function hydrateBackend(options: { clearError?: boolean } = {}): Promise<void> {
  if (!storeAccess || !enabledPredicate()) return;
  if (!activeUserId) return;
  if (hydratePromise) return hydratePromise;

  const userIdAtStart = activeUserId;
  useSyncStore.getState().beginHydrate();

  hydratePromise = (async () => {
    try {
      const results = await Promise.all(
        modules.map(async (module) => ({
          module,
          snapshot: await module.fetchSnapshot(),
        })),
      );
      // A session change happened while loading; discard the stale snapshot.
      if (activeUserId !== userIdAtStart) return;

      const patch: Record<string, any> = {};
      for (const { module, snapshot } of results) {
        for (const collection of module.collections) {
          for (const mapKey of Array.from(serverKeys.keys())) {
            if (mapKey.startsWith(`${collection.key}::`)) serverKeys.delete(mapKey);
          }
          const dtos = collection.select(snapshot) ?? [];
          // Mapping may need values mapped earlier in this same snapshot
          // (e.g. documents referencing freshly mapped folders).
          const mappingState = { ...storeAccess.getState(), ...patch };
          patch[collection.stateKey] = dtos.map((dto) => {
            const mapped = collection.mapServer(dto, undefined, mappingState);
            const clientKey = keyOf(collection, mapped);
            const serverKey = collection.serverKeyOf ? collection.serverKeyOf(dto) : clientKey;
            if (clientKey && serverKey) {
              serverKeys.set(pairKey(collection.key, clientKey), String(serverKey));
            }
            return mapped;
          });
        }
        if (module.extraHydratePatch) {
          Object.assign(
            patch,
            module.extraHydratePatch(snapshot, { ...storeAccess.getState(), ...patch }),
          );
        }
      }

      storeAccess?.setState((state) => {
        const next: Record<string, any> = { ...state, ...patch };
        const threads = next.assistantThreads;
        if (Array.isArray(threads) && threads.length > 0) {
          if (!threads.some((thread: any) => thread.id === next.assistantActiveThreadId)) {
            next.assistantActiveThreadId = threads[0].id;
          }
        }
        return next;
      });

      // Drop mappings for temporary optimistic ids now that the snapshot is
      // authoritative.
      tempKeys.clear();
      skippedCreates.clear();
      hydratedUserId = activeUserId;
      if (options.clearError !== false) useSyncStore.getState().clearError();
      useSyncStore.getState().finishHydrate();
    } catch (error) {
      if (activeUserId !== userIdAtStart) return;
      skippedCreates.clear();
      useSyncStore.getState().fail(
        getErrorMessage(error, 'Unable to load your workspace from the server.'),
      );
    } finally {
      hydratePromise = null;
    }
  })();

  return hydratePromise;
}

export async function startBackendWorkspace(userId: string): Promise<void> {
  if (activeUserId === userId && hydratedUserId === userId) return;
  const switchingUser = activeUserId !== userId;
  if (hydratedUserId !== userId) {
    serverKeys.clear();
    tempKeys.clear();
    skippedCreates.clear();
    hydratedUserId = null;
  }
  activeUserId = userId;
  // Prevent stale local/mock data from flashing as another account's workspace.
  if (switchingUser) {
    storeAccess?.reset();
  }
  useSyncStore.getState().clearError();
  await hydrateBackend();
}

export function stopBackendWorkspace(): void {
  activeUserId = null;
  hydratedUserId = null;
  hydratePromise = null;
  serverKeys.clear();
  tempKeys.clear();
  skippedCreates.clear();
  needsReconcile = false;
  useSyncStore.getState().reset();
  storeAccess?.reset();
}

export async function refreshBackendWorkspace(): Promise<void> {
  useSyncStore.getState().clearError();
  await hydrateBackend();
}

/* ------------------------------------------------------------------------- */
/* Mutation sync: store diff -> backend                                       */
/* ------------------------------------------------------------------------- */

function enqueue(op: Op): void {
  pendingOps += 1;
  useSyncStore.getState().setPending(pendingOps);
  queue = queue
    .then(() => runOp(op))
    .catch((error) => {
      handleSyncFailure(error);
    })
    .finally(() => {
      pendingOps -= 1;
      useSyncStore.getState().setPending(pendingOps);
      if (pendingOps === 0 && needsReconcile) {
        needsReconcile = false;
        if (!reconcileScheduled) {
          reconcileScheduled = true;
          void hydrateBackend({ clearError: false }).finally(() => {
            reconcileScheduled = false;
          });
        }
      }
    });
}

function handleSyncFailure(error: unknown): void {
  if (isApiError(error) && EPHEMERAL_ERROR_CODES.has(error.code)) {
    // The auth bridge already cleared the session; nothing to reconcile.
    return;
  }
  needsReconcile = true;
  useSyncStore.getState().fail(
    getErrorMessage(error, 'The server rejected a workspace change. Your data was refreshed.'),
  );
}

export function notifyWorkspaceChange(
  before: Record<string, any>,
  after: Record<string, any>,
): void {
  if (!storeAccess || !enabledPredicate()) return;
  if (!activeUserId || hydratedUserId !== activeUserId) return;
  if (before === after) return;

  const creates: Op[] = [];
  const updates: Op[] = [];
  const removes: Op[] = [];

  for (const module of modules) {
    for (const collection of module.collections) {
      if (!collection.create && !collection.update && !collection.remove) continue;
      const oldList = (before[collection.stateKey] as any[] | undefined) ?? [];
      const newList = (after[collection.stateKey] as any[] | undefined) ?? [];
      if (oldList === newList) continue;

      const oldMap = new Map<string, any>();
      for (const item of oldList) oldMap.set(keyOf(collection, item), item);
      const newMap = new Map<string, any>();
      for (const item of newList) newMap.set(keyOf(collection, item), item);

      for (const [key, item] of newMap) {
        const previous = oldMap.get(key);
        if (previous === undefined) {
          if (collection.create) creates.push({ type: 'create', collection, key });
        } else if (previous !== item) {
          if (
            collection.update &&
            fingerprintOf(collection, previous) !== fingerprintOf(collection, item)
          ) {
            updates.push({ type: 'update', collection, key });
          }
        }
      }
      for (const key of oldMap.keys()) {
        if (!newMap.has(key) && collection.remove) {
          removes.push({ type: 'remove', collection, key });
        }
      }
    }
  }

  // Creates first, then updates, then deletes so folder/assignment reassignment
  // updates reach the server before referenced parents are removed.
  for (const op of [...creates, ...updates, ...removes]) enqueue(op);
}

async function runOp(op: Op): Promise<void> {
  if (!storeAccess) return;
  const { collection } = op;
  const state = storeAccess.getState();
  const list = (state[collection.stateKey] as any[] | undefined) ?? [];
  const localKey = resolveLocalKey(collection.key, op.key);

  if (op.type === 'create') {
    if (!collection.create) return;
    const item = list.find((entry) => keyOf(collection, entry) === localKey);
    if (!item) {
      // The optimistic entity was removed before its create reached the
      // server. Skip both the create and the queued delete.
      skippedCreates.add(pairKey(collection.key, op.key));
      return;
    }
    const dto = await collection.create(item);
    const mapped = collection.mapServer(dto, item, storeAccess.getState());
    const newKey = keyOf(collection, mapped);
    const serverKey = collection.serverKeyOf ? collection.serverKeyOf(dto) : newKey;
    if (newKey !== op.key) tempKeys.set(pairKey(collection.key, op.key), newKey);
    if (newKey && serverKey) {
      serverKeys.set(pairKey(collection.key, newKey), String(serverKey));
    }
    applyMappedItem(collection, localKey, newKey, mapped);
    return;
  }

  if (op.type === 'update') {
    if (!collection.update) return;
    if (skippedCreates.has(pairKey(collection.key, op.key))) return;
    const lookupKey = tempKeys.has(pairKey(collection.key, op.key))
      ? resolveLocalKey(collection.key, op.key)
      : localKey;
    const item = list.find((entry) => keyOf(collection, entry) === lookupKey);
    if (!item) return;
    const serverId = resolveServerId(collection, lookupKey);
    const dto = await collection.update(serverId, item);
    const mapped = collection.mapServer(dto, item, storeAccess.getState());
    const newKey = keyOf(collection, mapped);
    const serverKey = collection.serverKeyOf ? collection.serverKeyOf(dto) : newKey;
    if (serverKey) serverKeys.set(pairKey(collection.key, lookupKey), String(serverKey));
    applyMappedItem(collection, lookupKey, newKey, mapped);
    return;
  }

  if (!collection.remove) return;
  if (skippedCreates.has(pairKey(collection.key, op.key))) {
    skippedCreates.delete(pairKey(collection.key, op.key));
    return;
  }
  const serverId = resolveServerId(collection, localKey);
  try {
    await collection.remove(serverId);
  } catch (error) {
    // A parent cascade (course/folder removal) can make child deletes return
    // 404; the desired end state is already reached.
    if (!(error instanceof ApiError && error.status === 404)) throw error;
  }
  serverKeys.delete(pairKey(collection.key, localKey));
  serverKeys.delete(pairKey(collection.key, op.key));
  tempKeys.delete(pairKey(collection.key, op.key));
}

function applyMappedItem(
  collection: SyncCollection,
  localKey: string,
  newKey: string,
  mapped: any,
): void {
  if (!storeAccess) return;
  storeAccess.setState((state) => {
    const list = state[collection.stateKey] as any[] | undefined;
    if (!Array.isArray(list)) return {};
    const index = list.findIndex((entry) => keyOf(collection, entry) === localKey);
    if (index === -1) return {};
    const next = [...list];
    next[index] = mapped;
    return { [collection.stateKey]: next };
  });
  // `newKey` is encoded in `mapped`; callers keep resolution maps in sync.
  void newKey;
}

/** Look up the backend id for a client key (used by assistant/automation flows). */
export function getServerKey(collectionKey: string, clientKey: string): string {
  return serverKeys.get(pairKey(collectionKey, clientKey)) ?? clientKey;
}

export function setServerKey(collectionKey: string, clientKey: string, serverId: string): void {
  serverKeys.set(pairKey(collectionKey, clientKey), serverId);
}

export function isKnownCollectionStateKey(stateKey: string): boolean {
  return Boolean(collectionForStateKey(stateKey));
}
