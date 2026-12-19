import { Prisma, PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import {
  CANONICAL_TMDB_GENRES,
  DEV_ADMIN_EMAIL,
  DEV_RESEARCHER_EMAIL,
  seedDatabase,
} from '../prisma/seed';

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

function getPostgresErrorCode(error: unknown): string | undefined {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const metaCode = (error.meta as { code?: unknown } | undefined)?.code;
    if (typeof metaCode === 'string') {
      return metaCode;
    }
    return error.code;
  }
  if (error instanceof Error) {
    const match = error.message.match(/Code:\s*`(\d{5})`/);
    if (match?.[1]) {
      return match[1];
    }
  }
  return undefined;
}

async function expectPostgresError(
  operation: () => Promise<unknown>,
  expectedSqlState: '23514' | '23505' | '23503',
  expectedConstraintFragment?: string,
): Promise<void> {
  let caught: unknown;
  try {
    await operation();
  } catch (error: unknown) {
    caught = error;
  }

  expect(caught).toBeDefined();
  const message = caught instanceof Error ? caught.message : String(caught);
  const code = getPostgresErrorCode(caught);
  expect(code === expectedSqlState || message.includes(expectedSqlState)).toBe(true);
  if (expectedConstraintFragment) {
    expect(message).toContain(expectedConstraintFragment);
  }
}

describe('PostgreSQL 16 Real Schema, Constraints, R-03 & Seed Tests (M1)', () => {
  let prisma: PrismaClient;
  const runSuffix = randomUUID().slice(0, 8);

  const createdUserIds: string[] = [];
  const createdMovieIds: string[] = [];
  const createdPersonIds: string[] = [];
  const createdDataSourceIds: string[] = [];
  const createdSyncJobIds: string[] = [];
  const createdBatchIds: string[] = [];
  const createdDatasetIds: string[] = [];
  const createdExperimentIds: string[] = [];
  const createdModelVersionIds: string[] = [];
  const createdRecLogIds: string[] = [];

  beforeAll(async () => {
    loadRootEnvIfMissing();
    prisma = new PrismaClient();
    await prisma.$connect();
  });

  afterAll(async () => {
    if (!prisma) {
      return;
    }
    // Delete in reverse dependency order so seeded data stays completely intact.
    if (createdRecLogIds.length > 0) {
      await prisma.recommendationLog.deleteMany({ where: { id: { in: createdRecLogIds } } });
    }
    if (createdModelVersionIds.length > 0) {
      await prisma.modelVersion.deleteMany({ where: { id: { in: createdModelVersionIds } } });
    }
    if (createdExperimentIds.length > 0) {
      await prisma.experiment.deleteMany({ where: { id: { in: createdExperimentIds } } });
    }
    if (createdDatasetIds.length > 0) {
      await prisma.experimentDataset.deleteMany({ where: { id: { in: createdDatasetIds } } });
    }
    if (createdMovieIds.length > 0) {
      await prisma.movie.deleteMany({ where: { id: { in: createdMovieIds } } });
    }
    if (createdPersonIds.length > 0) {
      await prisma.person.deleteMany({ where: { id: { in: createdPersonIds } } });
    }
    if (createdBatchIds.length > 0) {
      await prisma.importBatch.deleteMany({ where: { id: { in: createdBatchIds } } });
    }
    if (createdSyncJobIds.length > 0) {
      await prisma.syncJob.deleteMany({ where: { id: { in: createdSyncJobIds } } });
    }
    if (createdDataSourceIds.length > 0) {
      await prisma.dataSource.deleteMany({ where: { id: { in: createdDataSourceIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  });

  it('verifies PostgreSQL 16 extensions, exact 21 tables, GIN/FTS and partial indexes', async () => {
    const extensions = await prisma.$queryRaw<Array<{ extname: string }>>`
      SELECT extname FROM pg_extension WHERE extname IN ('pg_trgm', 'pgcrypto') ORDER BY extname
    `;
    expect(extensions.map((row) => row.extname)).toEqual(['pg_trgm', 'pgcrypto']);

    const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename
      FROM pg_tables
      WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
      ORDER BY tablename
    `;
    expect(tables.map((row) => row.tablename)).toEqual([
      'data_sources',
      'experiment_datasets',
      'experiment_metrics',
      'experiments',
      'external_ratings',
      'favorites',
      'genres',
      'import_batches',
      'model_versions',
      'movie_credits',
      'movie_genres',
      'movies',
      'people',
      'ratings',
      'raw_source_snapshots',
      'recommendation_logs',
      'refresh_tokens',
      'sync_jobs',
      'user_preferred_genres',
      'users',
      'watch_history',
    ]);

    const indexes = await prisma.$queryRaw<Array<{ indexname: string }>>`
      SELECT indexname
      FROM pg_indexes
      WHERE schemaname = 'public'
        AND indexname IN (
          'idx_movies_title_trgm',
          'idx_people_name_trgm',
          'idx_movies_fts',
          'idx_refresh_tokens_user_active',
          'idx_movies_active',
          'uq_sync_jobs_running_per_source',
          'uq_import_batches_single_primary_stats',
          'uq_model_versions_single_active',
          'uq_experiment_metrics_key'
        )
      ORDER BY indexname
    `;
    expect(indexes).toHaveLength(9);
  });

  it('verifies seed idempotency, production dev-user skip, and bcrypt.compare compatibility (incl. pgcrypto)', async () => {
    const first = await seedDatabase(prisma, { nodeEnv: 'development' });
    const countAfterFirst = {
      genres: await prisma.genre.count(),
      dataSources: await prisma.dataSource.count(),
      users: await prisma.user.count(),
    };

    const second = await seedDatabase(prisma, { nodeEnv: 'development' });
    const countAfterSecond = {
      genres: await prisma.genre.count(),
      dataSources: await prisma.dataSource.count(),
      users: await prisma.user.count(),
    };

    expect(first.genresUpserted).toBe(CANONICAL_TMDB_GENRES.length);
    expect(second.genresUpserted).toBe(19);
    expect(countAfterFirst).toEqual(countAfterSecond);
    expect(countAfterSecond.genres).toBeGreaterThanOrEqual(19);
    expect(countAfterSecond.dataSources).toBeGreaterThanOrEqual(2);

    const sciFi = await prisma.genre.findUnique({ where: { slug: 'science-fiction' } });
    expect(sciFi?.tmdbGenreId).toBe(878);
    expect(sciFi?.aliases).toContain('Sci-Fi');

    const prodSummary = await seedDatabase(prisma, { nodeEnv: 'production' });
    expect(prodSummary.devUsersSkippedForProduction).toBe(true);
    expect(prodSummary.devUsersUpserted).toBe(0);

    const adminUser = await prisma.user.findUniqueOrThrow({ where: { email: DEV_ADMIN_EMAIL } });
    const researcherUser = await prisma.user.findUniqueOrThrow({
      where: { email: DEV_RESEARCHER_EMAIL },
    });
    expect(adminUser.role).toBe('ADMIN');
    expect(researcherUser.role).toBe('RESEARCHER');

    const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'MovieMindAdmin!2026';
    const researcherPassword = process.env.SEED_RESEARCHER_PASSWORD ?? 'MovieMindResearcher!2026';
    expect(await bcrypt.compare(adminPassword, adminUser.passwordHash)).toBe(true);
    expect(await bcrypt.compare('WrongPassword!999', adminUser.passwordHash)).toBe(false);
    expect(await bcrypt.compare(researcherPassword, researcherUser.passwordHash)).toBe(true);

    // Also empirically verify PostgreSQL pgcrypto bf cost 12 hash compatibility with Node bcrypt.compare.
    const pgcryptoSample = 'PgCryptoVerify!2026';
    const pgRows = await prisma.$queryRaw<Array<{ hash: string }>>`
      SELECT crypt(${pgcryptoSample}, gen_salt('bf', 12)) AS hash
    `;
    const pgHash = pgRows[0]?.hash;
    expect(pgHash).toBeDefined();
    expect(await bcrypt.compare(pgcryptoSample, pgHash ?? '')).toBe(true);
    expect(await bcrypt.compare('Mismatch!2026', pgHash ?? '')).toBe(false);
  });

  it('enforces users.role CHECK constraint', async () => {
    const validUser = await prisma.user.create({
      data: {
        email: `role-ok-${runSuffix}@test.local`,
        username: `role_ok_${runSuffix}`,
        passwordHash: '$2b$12$placeholderhashvalueforconstraintcheck000000000000000000',
        fullName: 'Valid User Role',
        role: 'USER',
      },
    });
    createdUserIds.push(validUser.id);
    expect(validUser.role).toBe('USER');

    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO users (email, username, password_hash, full_name, role)
          VALUES (${`bad-role-${runSuffix}@test.local`}, ${`bad_role_${runSuffix}`}, 'hash', 'Bad Role', 'SUPER_ADMIN')
        `,
      '23514',
      'chk_users_role',
    );
  });

  it('enforces ratings.score 0.5-5.0 step 0.5 CHECK and unique (user_id, movie_id)', async () => {
    const user = await prisma.user.create({
      data: {
        email: `rater-${runSuffix}@test.local`,
        username: `rater_${runSuffix}`,
        passwordHash: 'hash',
        fullName: 'Rating Tester',
        role: 'USER',
      },
    });
    createdUserIds.push(user.id);

    const movieA = await prisma.movie.create({
      data: { title: `Constraint Movie A ${runSuffix}`, releaseYear: 2024, runtimeMinutes: 120 },
    });
    const movieB = await prisma.movie.create({
      data: { title: `Constraint Movie B ${runSuffix}`, releaseYear: 2025, runtimeMinutes: 105 },
    });
    createdMovieIds.push(movieA.id, movieB.id);

    // Valid half-star ratings succeed
    const validRating = await prisma.rating.create({
      data: { userId: user.id, movieId: movieA.id, score: new Prisma.Decimal('4.5') },
    });
    expect(Number(validRating.score)).toBe(4.5);

    const minValidRating = await prisma.rating.create({
      data: { userId: user.id, movieId: movieB.id, score: new Prisma.Decimal('0.5') },
    });
    expect(Number(minValidRating.score)).toBe(0.5);

    // Invalid scores (4.3, 0.0, 5.5) are rejected by PostgreSQL CHECK constraint
    for (const invalidScore of ['4.3', '0.0', '5.5']) {
      await expectPostgresError(
        () =>
          prisma.$executeRaw`
            INSERT INTO ratings (user_id, movie_id, score)
            VALUES (${user.id}::uuid, ${movieA.id}::uuid, ${invalidScore}::numeric(2,1))
          `,
        '23514',
        'chk_ratings_score',
      );
    }

    // Duplicate (user_id, movie_id) rejected
    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO ratings (user_id, movie_id, score)
          VALUES (${user.id}::uuid, ${movieA.id}::uuid, 4.0)
        `,
      '23505',
      'Key (user_id, movie_id)',
    );
  });

  it('enforces movies, movie_credits, and watch_history CHECK constraints', async () => {
    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO movies (title, release_year)
          VALUES (${`Too Old ${runSuffix}`}, 1800)
        `,
      '23514',
      'chk_movies_release_year',
    );

    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO movies (title, tmdb_vote_average)
          VALUES (${`Bad Vote ${runSuffix}`}, 11.5)
        `,
      '23514',
      'chk_movies_tmdb_vote_average',
    );

    const movie = await prisma.movie.create({
      data: { title: `Credits Test Movie ${runSuffix}` },
    });
    const person = await prisma.person.create({
      data: { name: `Actor Test ${runSuffix}` },
    });
    const user = await prisma.user.create({
      data: {
        email: `watcher-${runSuffix}@test.local`,
        username: `watcher_${runSuffix}`,
        passwordHash: 'hash',
        fullName: 'Watch Tester',
      },
    });
    createdMovieIds.push(movie.id);
    createdPersonIds.push(person.id);
    createdUserIds.push(user.id);

    const credit = await prisma.movieCredit.create({
      data: { movieId: movie.id, personId: person.id, creditType: 'ACTOR', castOrder: 0 },
    });
    expect(credit.creditType).toBe('ACTOR');

    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO movie_credits (movie_id, person_id, credit_type, cast_order)
          VALUES (${movie.id}::uuid, ${person.id}::uuid, 'PRODUCER', 1)
        `,
      '23514',
      'chk_movie_credits_credit_type',
    );

    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO watch_history (user_id, movie_id, progress_percent)
          VALUES (${user.id}::uuid, ${movie.id}::uuid, 101)
        `,
      '23514',
      'chk_watch_history_progress',
    );
  });

  it('enforces partial unique index uq_sync_jobs_running_per_source', async () => {
    const srcA = await prisma.dataSource.create({
      data: {
        code: `TEST_SRC_A_${runSuffix}`,
        name: 'Test Source A',
        sourceType: 'OFFICIAL_API',
        licenseName: 'Test License',
        attributionText: 'Test Attribution',
      },
    });
    const srcB = await prisma.dataSource.create({
      data: {
        code: `TEST_SRC_B_${runSuffix}`,
        name: 'Test Source B',
        sourceType: 'OPEN_DATASET',
        licenseName: 'Test License',
        attributionText: 'Test Attribution',
      },
    });
    createdDataSourceIds.push(srcA.id, srcB.id);

    const runningA = await prisma.syncJob.create({
      data: { dataSourceId: srcA.id, jobType: 'TMDB_DISCOVER', status: 'RUNNING' },
    });
    createdSyncJobIds.push(runningA.id);

    // Second RUNNING job for SAME source rejected
    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO sync_jobs (data_source_id, job_type, status)
          VALUES (${srcA.id}::uuid, 'TMDB_ENRICH', 'RUNNING')
        `,
      '23505',
      'Key (data_source_id)',
    );

    // RUNNING job for DIFFERENT source allowed
    const runningB = await prisma.syncJob.create({
      data: { dataSourceId: srcB.id, jobType: 'MOVIELENS_IMPORT', status: 'RUNNING' },
    });
    // COMPLETED job for SAME source allowed
    const completedA = await prisma.syncJob.create({
      data: { dataSourceId: srcA.id, jobType: 'TMDB_DELTA', status: 'COMPLETED' },
    });
    createdSyncJobIds.push(runningB.id, completedA.id);
    expect(runningB.status).toBe('RUNNING');
    expect(completedA.status).toBe('COMPLETED');
  });

  it('enforces import_batches single primary stats partial unique and primary-must-be-completed CHECK', async () => {
    const mlSource = await prisma.dataSource.findUniqueOrThrow({ where: { code: 'MOVIELENS' } });

    // IMPORTING batch cannot be primary stats source
    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO import_batches (
            data_source_id, dataset_version, batch_purpose, is_primary_stats_source,
            file_checksum, rating_scale_min, rating_scale_max, rating_scale_step, status
          )
          VALUES (
            ${mlSource.id}::uuid, 'ml-latest-small', 'DEV_FIXTURE', TRUE,
            ${`chk-importing-${runSuffix}`}, 0.5, 5.0, 0.5, 'IMPORTING'
          )
        `,
      '23514',
      'chk_import_batches_primary_completed',
    );

    // FAILED batch cannot be primary stats source
    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO import_batches (
            data_source_id, dataset_version, batch_purpose, is_primary_stats_source,
            file_checksum, rating_scale_min, rating_scale_max, rating_scale_step, status
          )
          VALUES (
            ${mlSource.id}::uuid, 'ml-latest-small', 'DEV_FIXTURE', TRUE,
            ${`chk-failed-${runSuffix}`}, 0.5, 5.0, 0.5, 'FAILED'
          )
        `,
      '23514',
      'chk_import_batches_primary_completed',
    );

    // First COMPLETED primary stats batch succeeds
    const primaryBatch = await prisma.importBatch.create({
      data: {
        dataSourceId: mlSource.id,
        datasetVersion: 'ml-25m-filtered',
        batchPurpose: 'BENCHMARK',
        isPrimaryStatsSource: true,
        fileChecksum: `primary-1-${runSuffix}`,
        ratingScaleMin: new Prisma.Decimal('0.50'),
        ratingScaleMax: new Prisma.Decimal('5.00'),
        ratingScaleStep: new Prisma.Decimal('0.50'),
        status: 'COMPLETED',
      },
    });
    createdBatchIds.push(primaryBatch.id);

    // Second COMPLETED primary stats batch rejected
    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO import_batches (
            data_source_id, dataset_version, batch_purpose, is_primary_stats_source,
            file_checksum, rating_scale_min, rating_scale_max, rating_scale_step, status
          )
          VALUES (
            ${mlSource.id}::uuid, 'ml-latest-small', 'DEV_FIXTURE', TRUE,
            ${`primary-2-${runSuffix}`}, 0.5, 5.0, 0.5, 'COMPLETED'
          )
        `,
      '23505',
      'Key ((1))=(1)',
    );

    // Non-primary COMPLETED batch succeeds alongside primary
    const secondaryBatch = await prisma.importBatch.create({
      data: {
        dataSourceId: mlSource.id,
        datasetVersion: 'ml-latest-small',
        batchPurpose: 'DEV_FIXTURE',
        isPrimaryStatsSource: false,
        fileChecksum: `secondary-${runSuffix}`,
        ratingScaleMin: new Prisma.Decimal('0.50'),
        ratingScaleMax: new Prisma.Decimal('5.00'),
        ratingScaleStep: new Prisma.Decimal('0.50'),
        status: 'COMPLETED',
      },
    });
    createdBatchIds.push(secondaryBatch.id);
    expect(secondaryBatch.isPrimaryStatsSource).toBe(false);
  });

  it('enforces R-03 for MOVIELENS_ONLY, MOVIEMIND_ONLY, COMBINED and ON DELETE RESTRICT on import_batches', async () => {
    const researcher = await prisma.user.findUniqueOrThrow({
      where: { email: DEV_RESEARCHER_EMAIL },
    });
    const mlSource = await prisma.dataSource.findUniqueOrThrow({ where: { code: 'MOVIELENS' } });

    const batch = await prisma.importBatch.create({
      data: {
        dataSourceId: mlSource.id,
        datasetVersion: 'ml-latest-small',
        batchPurpose: 'DEV_FIXTURE',
        isPrimaryStatsSource: false,
        fileChecksum: `r03-batch-${runSuffix}`,
        ratingScaleMin: new Prisma.Decimal('0.50'),
        ratingScaleMax: new Prisma.Decimal('5.00'),
        ratingScaleStep: new Prisma.Decimal('0.50'),
        status: 'COMPLETED',
      },
    });
    createdBatchIds.push(batch.id);

    // 1. MOVIELENS_ONLY with valid import_batch_id -> VALID
    const mlDataset = await prisma.experimentDataset.create({
      data: {
        createdBy: researcher.id,
        importBatchId: batch.id,
        name: `ML Snapshot ${runSuffix}`,
        sourceScope: 'MOVIELENS_ONLY',
        splitStrategy: 'TEMPORAL_70_15_15',
        configJson: { minUserRatings: 5 },
        status: 'READY',
      },
    });
    createdDatasetIds.push(mlDataset.id);
    expect(mlDataset.importBatchId).toBe(batch.id);

    // 2. MOVIELENS_ONLY with NULL import_batch_id -> REJECTED
    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO experiment_datasets (created_by, import_batch_id, name, source_scope, split_strategy, config_json)
          VALUES (${researcher.id}::uuid, NULL, 'Invalid ML Null Batch', 'MOVIELENS_ONLY', 'TEMPORAL_70_15_15', '{}'::jsonb)
        `,
      '23514',
      'chk_experiment_datasets_scope_import_batch',
    );

    // 3. MOVIEMIND_ONLY with NULL import_batch_id -> VALID
    const mmDataset = await prisma.experimentDataset.create({
      data: {
        createdBy: researcher.id,
        importBatchId: null,
        name: `MM Snapshot ${runSuffix}`,
        sourceScope: 'MOVIEMIND_ONLY',
        splitStrategy: 'PER_USER_TEMPORAL_70_15_15',
        configJson: { minUserRatings: 3 },
        status: 'READY',
      },
    });
    createdDatasetIds.push(mmDataset.id);
    expect(mmDataset.importBatchId).toBeNull();

    // 4. MOVIEMIND_ONLY with non-null import_batch_id -> REJECTED
    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO experiment_datasets (created_by, import_batch_id, name, source_scope, split_strategy, config_json)
          VALUES (${researcher.id}::uuid, ${batch.id}::uuid, 'Invalid MM With Batch', 'MOVIEMIND_ONLY', 'TEMPORAL_70_15_15', '{}'::jsonb)
        `,
      '23514',
      'chk_experiment_datasets_scope_import_batch',
    );

    // 5. COMBINED (both NULL and non-null batch) -> REJECTED per Blueprint v2.0.1 (04-DATABASE-DESIGN.md)
    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO experiment_datasets (created_by, import_batch_id, name, source_scope, split_strategy, config_json)
          VALUES (${researcher.id}::uuid, NULL, 'Invalid Combined Null', 'COMBINED', 'TEMPORAL_70_15_15', '{}'::jsonb)
        `,
      '23514',
      'chk_experiment_datasets_',
    );

    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO experiment_datasets (created_by, import_batch_id, name, source_scope, split_strategy, config_json)
          VALUES (${researcher.id}::uuid, ${batch.id}::uuid, 'Invalid Combined With Batch', 'COMBINED', 'TEMPORAL_70_15_15', '{}'::jsonb)
        `,
      '23514',
      'chk_experiment_datasets_',
    );

    // 6. Deleting an import_batches row pinned by experiment_datasets -> REJECTED (ON DELETE RESTRICT)
    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          DELETE FROM import_batches WHERE id = ${batch.id}::uuid
        `,
      '23503',
    );
  });

  it('enforces single ACTIVE model_version and experiment_metrics UNIQUE NULLS NOT DISTINCT', async () => {
    const researcher = await prisma.user.findUniqueOrThrow({
      where: { email: DEV_RESEARCHER_EMAIL },
    });

    const dataset = await prisma.experimentDataset.create({
      data: {
        createdBy: researcher.id,
        importBatchId: null,
        name: `Model & Metrics Dataset ${runSuffix}`,
        sourceScope: 'MOVIEMIND_ONLY',
        splitStrategy: 'KFOLD_5_WITH_TEST',
        configJson: {},
        status: 'READY',
      },
    });
    createdDatasetIds.push(dataset.id);

    const experiment = await prisma.experiment.create({
      data: {
        datasetId: dataset.id,
        createdBy: researcher.id,
        name: `SVD Baseline ${runSuffix}`,
        researchQuestion: 'RQ3',
        algorithmFamily: 'CF_SVD',
        status: 'COMPLETED',
      },
    });
    createdExperimentIds.push(experiment.id);

    // First metric with nullable k_value = NULL (RMSE) succeeds
    const rmse = await prisma.experimentMetric.create({
      data: {
        experimentId: experiment.id,
        evalSplit: 'TEST',
        metricName: 'RMSE',
        kValue: null,
        sliceName: 'ALL',
        metricValue: 0.8721,
      },
    });
    expect(rmse.kValue).toBeNull();

    // Duplicate metric with k_value = NULL MUST be rejected by UNIQUE NULLS NOT DISTINCT
    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO experiment_metrics (experiment_id, eval_split, metric_name, k_value, slice_name, metric_value)
          VALUES (${experiment.id}::uuid, 'TEST', 'RMSE', NULL, 'ALL', 0.8800)
        `,
      '23505',
      'Key (experiment_id, eval_split, metric_name, k_value, slice_name)',
    );

    // Distinct k_value rows (10 vs 20) succeed; duplicate k_value = 10 rejected
    await prisma.experimentMetric.create({
      data: {
        experimentId: experiment.id,
        evalSplit: 'TEST',
        metricName: 'NDCG',
        kValue: 10,
        sliceName: 'ALL',
        metricValue: 0.341,
      },
    });
    await prisma.experimentMetric.create({
      data: {
        experimentId: experiment.id,
        evalSplit: 'TEST',
        metricName: 'NDCG',
        kValue: 20,
        sliceName: 'ALL',
        metricValue: 0.389,
      },
    });
    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO experiment_metrics (experiment_id, eval_split, metric_name, k_value, slice_name, metric_value)
          VALUES (${experiment.id}::uuid, 'TEST', 'NDCG', 10, 'ALL', 0.350)
        `,
      '23505',
      'Key (experiment_id, eval_split, metric_name, k_value, slice_name)',
    );

    // Single ACTIVE model_versions partial unique guard
    const activeModel = await prisma.modelVersion.create({
      data: {
        experimentId: experiment.id,
        datasetId: dataset.id,
        versionTag: `svd-active-${runSuffix}`,
        algorithmFamily: 'CF_SVD',
        artifactPath: `storage/models/svd-active-${runSuffix}.joblib`,
        sha256Checksum: 'a'.repeat(64),
        status: 'ACTIVE',
      },
    });
    createdModelVersionIds.push(activeModel.id);

    await expectPostgresError(
      () =>
        prisma.$executeRaw`
          INSERT INTO model_versions (experiment_id, dataset_id, version_tag, algorithm_family, artifact_path, sha256_checksum, status)
          VALUES (${experiment.id}::uuid, ${dataset.id}::uuid, ${`svd-active-2-${runSuffix}`}, 'CF_SVD', 'storage/models/dup.joblib', ${'b'.repeat(64)}, 'ACTIVE')
        `,
      '23505',
      'Key ((1))=(1)',
    );

    // READY and ARCHIVED models allowed concurrently with ACTIVE model
    const readyModel = await prisma.modelVersion.create({
      data: {
        experimentId: experiment.id,
        datasetId: dataset.id,
        versionTag: `hybrid-ready-${runSuffix}`,
        algorithmFamily: 'HYBRID',
        artifactPath: `storage/models/hybrid-ready-${runSuffix}.joblib`,
        sha256Checksum: 'c'.repeat(64),
        status: 'READY',
      },
    });
    createdModelVersionIds.push(readyModel.id);
    expect(readyModel.status).toBe('READY');
  });

  it('verifies FK ON DELETE CASCADE and ON DELETE SET NULL behaviors', async () => {
    const tempUser = await prisma.user.create({
      data: {
        email: `cascade-${runSuffix}@test.local`,
        username: `cascade_${runSuffix}`,
        passwordHash: 'hash',
        fullName: 'Cascade User',
      },
    });
    const tempMovie = await prisma.movie.create({
      data: { title: `Cascade Movie ${runSuffix}` },
    });
    createdMovieIds.push(tempMovie.id);

    const token = await prisma.refreshToken.create({
      data: {
        userId: tempUser.id,
        tokenHash: `tok-${runSuffix}-${randomUUID()}`,
        expiresAt: new Date(Date.now() + 3600_000),
      },
    });
    const recLog = await prisma.recommendationLog.create({
      data: {
        userId: tempUser.id,
        sourceMovieId: tempMovie.id,
        requestType: 'PERSONALIZED',
        strategyUsed: 'POPULARITY_FALLBACK',
        requestedK: 10,
        latencyMs: 12,
        fallbackUsed: true,
      },
    });
    createdRecLogIds.push(recLog.id);

    // Deleting user cascades refresh_tokens and sets recommendation_logs.user_id to NULL
    await prisma.user.delete({ where: { id: tempUser.id } });

    expect(await prisma.refreshToken.findUnique({ where: { id: token.id } })).toBeNull();
    const updatedLog = await prisma.recommendationLog.findUniqueOrThrow({
      where: { id: recLog.id },
    });
    expect(updatedLog.userId).toBeNull();
    expect(updatedLog.sourceMovieId).toBe(tempMovie.id);
  });
});
