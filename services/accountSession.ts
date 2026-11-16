export interface AccountSessionSnapshot {
  userId: string;
  generation: number;
}

let activeUserId: string | null = null;
let generation = 0;
let accountCleanupPromise: Promise<void> = Promise.resolve();

export function activateAccountSession(userId: string | null | undefined): void {
  if (!userId) return;
  if (activeUserId !== userId) {
    activeUserId = userId;
    generation += 1;
  }
}

export function invalidateAccountSession(): void {
  activeUserId = null;
  generation += 1;
}

export function getActiveAccountId(): string | null {
  return activeUserId;
}

export function captureAccountSession(): AccountSessionSnapshot | null {
  if (!activeUserId) return null;
  return { userId: activeUserId, generation };
}

export function isAccountSessionCurrent(
  snapshot: AccountSessionSnapshot | null,
): snapshot is AccountSessionSnapshot {
  return Boolean(
    snapshot &&
      activeUserId === snapshot.userId &&
      generation === snapshot.generation,
  );
}

export function registerAccountCleanup(promise: Promise<void>): void {
  accountCleanupPromise = Promise.allSettled([accountCleanupPromise, promise]).then(
    () => undefined,
  );
}

export async function waitForAccountCleanup(): Promise<void> {
  await accountCleanupPromise;
}
