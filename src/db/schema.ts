import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const valleySnapshots = pgTable('valley_snapshots', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  day: integer('day').notNull().default(1),
  seasonIndex: integer('season_index').notNull().default(0),
  minuteOfDay: integer('minute_of_day').notNull().default(450),
  weather: text('weather').notNull().default('sunny'),
  foodStock: integer('food_stock').notNull().default(240),
  knowledgePoints: integer('knowledge_points').notNull().default(35),
  harmony: integer('harmony').notNull().default(92),
  stateJson: text('state_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const valleyNotes = pgTable('valley_notes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  category: text('category').notNull().default('council'),
  pinned: boolean('pinned').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const ballotArchives = pgTable('ballot_archives', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  day: integer('day').notNull(),
  electionTitle: text('election_title').notNull(),
  winningProposal: text('winning_proposal').notNull(),
  totalVotes: integer('total_votes').notNull().default(0),
  ballotsJson: text('ballots_json').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  snapshots: many(valleySnapshots),
  notes: many(valleyNotes),
  ballotArchives: many(ballotArchives),
}));

export const valleySnapshotsRelations = relations(valleySnapshots, ({ one }) => ({
  owner: one(users, {
    fields: [valleySnapshots.userId],
    references: [users.id],
  }),
}));

export const valleyNotesRelations = relations(valleyNotes, ({ one }) => ({
  owner: one(users, {
    fields: [valleyNotes.userId],
    references: [users.id],
  }),
}));

export const ballotArchivesRelations = relations(ballotArchives, ({ one }) => ({
  owner: one(users, {
    fields: [ballotArchives.userId],
    references: [users.id],
  }),
}));
