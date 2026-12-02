import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  ballotArchives,
  users,
  valleyNotes,
  valleySnapshots,
} from './schema.ts';

const USER_CACHE_TTL_MS = 5 * 60 * 1000;
const syncedUserCache = new Map<
  string,
  {
    user: { id: number; uid: string; email: string; displayName: string; createdAt: Date };
    expiresAt: number;
  }
>();

function isTransientDbError(error: unknown): boolean {
  const err = error as { code?: string; message?: string; cause?: { code?: string; message?: string } };
  const code = err?.code || err?.cause?.code || '';
  const msg = `${err?.message || ''} ${err?.cause?.message || ''}`.toLowerCase();
  if (['ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'EPIPE', '57P01', '57P02', '57P03', '08006', '08003', '08000'].includes(code)) {
    return true;
  }
  return (
    msg.includes('connection terminated') ||
    msg.includes('timeout') ||
    msg.includes('econnreset') ||
    msg.includes('econnrefused') ||
    msg.includes('socket') ||
    msg.includes('too many clients') ||
    msg.includes('starting up')
  );
}

async function withDbRetry<T>(operation: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts && isTransientDbError(error)) {
        const delayMs = 350 * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName = ''
) {
  const safeEmail = email || `${uid}@valley.local`;
  const safeName = displayName || '';
  const cached = syncedUserCache.get(uid);
  if (
    cached &&
    cached.expiresAt > Date.now() &&
    cached.user.email === safeEmail &&
    cached.user.displayName === safeName
  ) {
    return cached.user;
  }

  try {
    const user = await withDbRetry(async () => {
      const result = await db
        .insert(users)
        .values({
          uid,
          email: safeEmail,
          displayName: safeName,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: safeEmail,
            displayName: safeName,
          },
        })
        .returning();

      return result[0];
    });

    if (user) {
      syncedUserCache.set(uid, {
        user,
        expiresAt: Date.now() + USER_CACHE_TTL_MS,
      });
    }
    return user;
  } catch (error) {
    console.error('Failed to upsert user:', error);
    throw new Error('Could not synchronize user profile.', { cause: error });
  }
}

export async function listSnapshots(userId: number) {
  try {
    return await withDbRetry(() =>
      db
        .select({
          id: valleySnapshots.id,
          name: valleySnapshots.name,
          day: valleySnapshots.day,
          seasonIndex: valleySnapshots.seasonIndex,
          minuteOfDay: valleySnapshots.minuteOfDay,
          weather: valleySnapshots.weather,
          foodStock: valleySnapshots.foodStock,
          knowledgePoints: valleySnapshots.knowledgePoints,
          harmony: valleySnapshots.harmony,
          updatedAt: valleySnapshots.updatedAt,
        })
        .from(valleySnapshots)
        .where(eq(valleySnapshots.userId, userId))
        .orderBy(desc(valleySnapshots.updatedAt))
    );
  } catch (error) {
    console.error('Failed to list snapshots:', error);
    throw new Error('Unable to load saved valley snapshots.', { cause: error });
  }
}

export async function getSnapshotById(userId: number, snapshotId: number) {
  try {
    const rows = await withDbRetry(() =>
      db
        .select()
        .from(valleySnapshots)
        .where(
          and(
            eq(valleySnapshots.id, snapshotId),
            eq(valleySnapshots.userId, userId)
          )
        )
        .limit(1)
    );
    return rows[0] ?? null;
  } catch (error) {
    console.error('Failed to fetch snapshot:', error);
    throw new Error('Unable to load selected snapshot.', { cause: error });
  }
}

export async function saveSnapshot(
  userId: number,
  data: {
    name: string;
    day: number;
    seasonIndex: number;
    minuteOfDay: number;
    weather: string;
    foodStock: number;
    knowledgePoints: number;
    harmony: number;
    stateJson: string;
  }
) {
  try {
    const [inserted] = await withDbRetry(() =>
      db
        .insert(valleySnapshots)
        .values({
          userId,
          name: data.name,
          day: data.day,
          seasonIndex: data.seasonIndex,
          minuteOfDay: data.minuteOfDay,
          weather: data.weather,
          foodStock: data.foodStock,
          knowledgePoints: data.knowledgePoints,
          harmony: data.harmony,
          stateJson: data.stateJson,
          updatedAt: new Date(),
        })
        .returning()
    );
    return inserted;
  } catch (error) {
    console.error('Failed to save snapshot:', error);
    throw new Error('Unable to save valley snapshot.', { cause: error });
  }
}

export async function deleteSnapshot(userId: number, snapshotId: number) {
  try {
    const [deleted] = await withDbRetry(() =>
      db
        .delete(valleySnapshots)
        .where(
          and(
            eq(valleySnapshots.id, snapshotId),
            eq(valleySnapshots.userId, userId)
          )
        )
        .returning()
    );
    return deleted ?? null;
  } catch (error) {
    console.error('Failed to delete snapshot:', error);
    throw new Error('Unable to delete valley snapshot.', { cause: error });
  }
}

export async function listNotes(userId: number) {
  try {
    return await withDbRetry(() =>
      db
        .select()
        .from(valleyNotes)
        .where(eq(valleyNotes.userId, userId))
        .orderBy(desc(valleyNotes.pinned), desc(valleyNotes.updatedAt))
    );
  } catch (error) {
    console.error('Failed to list notes:', error);
    throw new Error('Unable to load valley notes.', { cause: error });
  }
}

export async function createNote(
  userId: number,
  data: { title: string; content: string; category: string; pinned?: boolean }
) {
  try {
    const [inserted] = await withDbRetry(() =>
      db
        .insert(valleyNotes)
        .values({
          userId,
          title: data.title,
          content: data.content,
          category: data.category,
          pinned: Boolean(data.pinned),
          updatedAt: new Date(),
        })
        .returning()
    );
    return inserted;
  } catch (error) {
    console.error('Failed to create note:', error);
    throw new Error('Unable to create valley note.', { cause: error });
  }
}

export async function updateNote(
  userId: number,
  noteId: number,
  data: { title?: string; content?: string; category?: string; pinned?: boolean }
) {
  try {
    const [updated] = await withDbRetry(() =>
      db
        .update(valleyNotes)
        .set({
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.content !== undefined ? { content: data.content } : {}),
          ...(data.category !== undefined ? { category: data.category } : {}),
          ...(data.pinned !== undefined ? { pinned: data.pinned } : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(valleyNotes.id, noteId), eq(valleyNotes.userId, userId)))
        .returning()
    );
    return updated ?? null;
  } catch (error) {
    console.error('Failed to update note:', error);
    throw new Error('Unable to update valley note.', { cause: error });
  }
}

export async function deleteNote(userId: number, noteId: number) {
  try {
    const [deleted] = await withDbRetry(() =>
      db
        .delete(valleyNotes)
        .where(and(eq(valleyNotes.id, noteId), eq(valleyNotes.userId, userId)))
        .returning()
    );
    return deleted ?? null;
  } catch (error) {
    console.error('Failed to delete note:', error);
    throw new Error('Unable to delete valley note.', { cause: error });
  }
}

export async function listBallotArchives(userId: number) {
  try {
    return await withDbRetry(() =>
      db
        .select()
        .from(ballotArchives)
        .where(eq(ballotArchives.userId, userId))
        .orderBy(desc(ballotArchives.createdAt))
        .limit(30)
    );
  } catch (error) {
    console.error('Failed to list ballot archives:', error);
    throw new Error('Unable to load ballot history.', { cause: error });
  }
}

export async function saveBallotArchive(
  userId: number,
  data: {
    day: number;
    electionTitle: string;
    winningProposal: string;
    totalVotes: number;
    ballotsJson: string;
  }
) {
  try {
    const [inserted] = await withDbRetry(() =>
      db
        .insert(ballotArchives)
        .values({
          userId,
          day: data.day,
          electionTitle: data.electionTitle,
          winningProposal: data.winningProposal,
          totalVotes: data.totalVotes,
          ballotsJson: data.ballotsJson,
        })
        .returning()
    );
    return inserted;
  } catch (error) {
    console.error('Failed to save ballot archive:', error);
    throw new Error('Unable to archive ballot results.', { cause: error });
  }
}
