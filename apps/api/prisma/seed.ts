import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';

export interface CanonicalGenreSeed {
  slug: string;
  name: string;
  tmdbGenreId: number;
  aliases: string[];
}

export const CANONICAL_TMDB_GENRES: readonly CanonicalGenreSeed[] = [
  { slug: 'action', name: 'Action', tmdbGenreId: 28, aliases: [] },
  { slug: 'adventure', name: 'Adventure', tmdbGenreId: 12, aliases: [] },
  { slug: 'animation', name: 'Animation', tmdbGenreId: 16, aliases: [] },
  { slug: 'comedy', name: 'Comedy', tmdbGenreId: 35, aliases: [] },
  { slug: 'crime', name: 'Crime', tmdbGenreId: 80, aliases: ['Film-Noir'] },
  { slug: 'documentary', name: 'Documentary', tmdbGenreId: 99, aliases: [] },
  { slug: 'drama', name: 'Drama', tmdbGenreId: 18, aliases: [] },
  { slug: 'family', name: 'Family', tmdbGenreId: 10751, aliases: ['Children'] },
  { slug: 'fantasy', name: 'Fantasy', tmdbGenreId: 14, aliases: [] },
  { slug: 'history', name: 'History', tmdbGenreId: 36, aliases: [] },
  { slug: 'horror', name: 'Horror', tmdbGenreId: 27, aliases: [] },
  { slug: 'music', name: 'Music', tmdbGenreId: 10402, aliases: ['Musical'] },
  { slug: 'mystery', name: 'Mystery', tmdbGenreId: 9648, aliases: [] },
  { slug: 'romance', name: 'Romance', tmdbGenreId: 10749, aliases: [] },
  { slug: 'science-fiction', name: 'Science Fiction', tmdbGenreId: 878, aliases: ['Sci-Fi'] },
  { slug: 'tv-movie', name: 'TV Movie', tmdbGenreId: 10770, aliases: [] },
  { slug: 'thriller', name: 'Thriller', tmdbGenreId: 53, aliases: [] },
  { slug: 'war', name: 'War', tmdbGenreId: 10752, aliases: [] },
  { slug: 'western', name: 'Western', tmdbGenreId: 37, aliases: [] },
];

export const DATA_SOURCES_SEED = [
  {
    code: 'TMDB_V3',
    name: 'The Movie Database (TMDb) Official API v3',
    sourceType: 'OFFICIAL_API',
    baseUrl: 'https://api.themoviedb.org/3',
    licenseName: 'TMDb API Terms of Use',
    attributionText: 'This product uses the TMDB API but is not endorsed or certified by TMDB.',
    isEnabled: true,
    lastSyncStatus: 'IDLE',
  },
  {
    code: 'MOVIELENS',
    name: 'GroupLens MovieLens Open Datasets',
    sourceType: 'OPEN_DATASET',
    baseUrl: 'https://grouplens.org/datasets/movielens/',
    licenseName: 'GroupLens Research Non-Commercial License',
    attributionText:
      'F. Maxwell Harper and Joseph A. Konstan. 2015. The MovieLens Datasets: History and Context. ACM Transactions on Interactive Intelligent Systems (TiiS) 5, 4.',
    isEnabled: true,
    lastSyncStatus: 'IDLE',
  },
] as const;

export const DEV_ADMIN_EMAIL = 'admin@moviemind.local';
export const DEV_RESEARCHER_EMAIL = 'researcher@moviemind.local';

function loadRootEnvIfMissing(): void {
  if (process.env.DATABASE_URL) {
    return;
  }
  const candidates = [
    resolve(__dirname, '..', '..', '..', '.env'),
    resolve(__dirname, '..', '.env'),
  ];
  for (const envPath of candidates) {
    if (!existsSync(envPath)) {
      continue;
    }
    const content = readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) {
        continue;
      }
      const eqIndex = line.indexOf('=');
      if (eqIndex <= 0) {
        continue;
      }
      const key = line.slice(0, eqIndex).trim();
      let value = line.slice(eqIndex + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
    break;
  }
}

export interface SeedSummary {
  genresUpserted: number;
  dataSourcesUpserted: number;
  devUsersUpserted: number;
  devUsersSkippedForProduction: boolean;
}

export async function seedDatabase(
  prisma: PrismaClient,
  options?: {
    nodeEnv?: string;
    bcryptRounds?: number;
    adminPassword?: string;
    researcherPassword?: string;
  },
): Promise<SeedSummary> {
  const nodeEnv = options?.nodeEnv ?? process.env.NODE_ENV ?? 'development';
  const configuredRounds = Number(options?.bcryptRounds ?? process.env.BCRYPT_ROUNDS ?? 12);
  const bcryptRounds =
    Number.isInteger(configuredRounds) && configuredRounds >= 12 ? configuredRounds : 12;

  for (const genre of CANONICAL_TMDB_GENRES) {
    await prisma.genre.upsert({
      where: { slug: genre.slug },
      update: {
        name: genre.name,
        tmdbGenreId: genre.tmdbGenreId,
        aliases: genre.aliases,
      },
      create: {
        slug: genre.slug,
        name: genre.name,
        tmdbGenreId: genre.tmdbGenreId,
        aliases: genre.aliases,
      },
    });
  }

  for (const source of DATA_SOURCES_SEED) {
    await prisma.dataSource.upsert({
      where: { code: source.code },
      update: {
        name: source.name,
        sourceType: source.sourceType,
        baseUrl: source.baseUrl,
        licenseName: source.licenseName,
        attributionText: source.attributionText,
      },
      create: {
        code: source.code,
        name: source.name,
        sourceType: source.sourceType,
        baseUrl: source.baseUrl,
        licenseName: source.licenseName,
        attributionText: source.attributionText,
        isEnabled: source.isEnabled,
        lastSyncStatus: source.lastSyncStatus,
      },
    });
  }

  if (nodeEnv === 'production') {
    return {
      genresUpserted: CANONICAL_TMDB_GENRES.length,
      dataSourcesUpserted: DATA_SOURCES_SEED.length,
      devUsersUpserted: 0,
      devUsersSkippedForProduction: true,
    };
  }

  // Local development / test fallback credentials ONLY (never created when NODE_ENV === 'production').
  const adminPassword =
    options?.adminPassword ?? process.env.SEED_ADMIN_PASSWORD ?? 'MovieMindAdmin!2026';
  const researcherPassword =
    options?.researcherPassword ??
    process.env.SEED_RESEARCHER_PASSWORD ??
    'MovieMindResearcher!2026';

  const devUsers = [
    {
      email: DEV_ADMIN_EMAIL,
      username: 'admin',
      fullName: 'MovieMind Dev Admin',
      role: 'ADMIN',
      password: adminPassword,
    },
    {
      email: DEV_RESEARCHER_EMAIL,
      username: 'researcher',
      fullName: 'MovieMind Dev Researcher',
      role: 'RESEARCHER',
      password: researcherPassword,
    },
  ] as const;

  for (const account of devUsers) {
    const existing = await prisma.user.findUnique({ where: { email: account.email } });
    if (existing) {
      await prisma.user.update({
        where: { email: account.email },
        data: {
          fullName: account.fullName,
          role: account.role,
          isActive: true,
        },
      });
    } else {
      const passwordHash = await bcrypt.hash(account.password, bcryptRounds);
      await prisma.user.create({
        data: {
          email: account.email,
          username: account.username,
          passwordHash,
          fullName: account.fullName,
          role: account.role,
          isActive: true,
        },
      });
    }
  }

  return {
    genresUpserted: CANONICAL_TMDB_GENRES.length,
    dataSourcesUpserted: DATA_SOURCES_SEED.length,
    devUsersUpserted: devUsers.length,
    devUsersSkippedForProduction: false,
  };
}

async function main(): Promise<void> {
  loadRootEnvIfMissing();
  const prisma = new PrismaClient();
  try {
    const summary = await seedDatabase(prisma);
    process.stdout.write(
      `Seed completed: genres=${summary.genresUpserted}, dataSources=${summary.dataSourcesUpserted}, devUsers=${summary.devUsersUpserted}, prodSkipped=${String(summary.devUsersSkippedForProduction)}\n`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  void main().catch((err: unknown) => {
    process.stderr.write(`Seed failed: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  });
}
