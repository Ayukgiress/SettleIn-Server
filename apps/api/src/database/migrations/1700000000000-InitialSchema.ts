import { MigrationInterface, QueryRunner, Table, TableIndex, TableForeignKey } from 'typeorm';

export class InitialSchema1700000000000 implements MigrationInterface {
  name = 'InitialSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'users',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'gen_random_uuid()' },
          { name: 'email', type: 'varchar', isUnique: true },
          { name: 'password_hash', type: 'varchar' },
          { name: 'language', type: 'varchar', length: '5', default: "'en'" },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
          { name: 'deleted_at', type: 'timestamptz', isNullable: true },
        ],
      }),
      true,
    );

    await queryRunner.createTable(
      new Table({
        name: 'user_profiles',
        columns: [
          { name: 'user_id', type: 'uuid', isPrimary: true },
          { name: 'destination_region', type: 'varchar' },
          { name: 'status', type: 'varchar' },
          { name: 'arrival_date', type: 'date' },
          { name: 'permit_type', type: 'varchar' },
          { name: 'job_start_date', type: 'date', isNullable: true },
          { name: 'origin_country', type: 'varchar', length: '2', isNullable: true },
          { name: 'education_level', type: 'varchar', isNullable: true },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'user_profiles',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedColumnNames: ['id'],
        referencedTableName: 'users',
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'country_pack_versions',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'gen_random_uuid()' },
          { name: 'country_code', type: 'varchar', length: '2' },
          { name: 'region', type: 'varchar' },
          { name: 'version', type: 'int' },
          { name: 'status', type: 'varchar', default: "'draft'" },
          { name: 'content', type: 'jsonb' },
          { name: 'published_at', type: 'timestamptz', isNullable: true },
        ],
      }),
      true,
    );

    await queryRunner.createIndex(
      'country_pack_versions',
      new TableIndex({
        name: 'idx_country_pack_versions_published_unique',
        columnNames: ['country_code', 'region'],
        isUnique: true,
        where: "status = 'published'",
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'timeline_items',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'gen_random_uuid()' },
          { name: 'user_id', type: 'uuid' },
          { name: 'pack_version_id', type: 'uuid' },
          { name: 'item_key', type: 'varchar' },
          { name: 'due_date', type: 'date' },
          { name: 'status', type: 'varchar', default: "'not_started'" },
          { name: 'priority', type: 'int' },
          { name: 'updated_at', type: 'timestamptz', default: 'now()' },
          { name: 'client_updated_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createIndex(
      'timeline_items',
      new TableIndex({
        name: 'idx_timeline_items_user_item_unique',
        columnNames: ['user_id', 'item_key'],
        isUnique: true,
      }),
    );

    await queryRunner.createForeignKey(
      'timeline_items',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedColumnNames: ['id'],
        referencedTableName: 'users',
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'timeline_items',
      new TableForeignKey({
        columnNames: ['pack_version_id'],
        referencedColumnNames: ['id'],
        referencedTableName: 'country_pack_versions',
        onDelete: 'RESTRICT',
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'document_marks',
        columns: [
          { name: 'user_id', type: 'uuid' },
          { name: 'item_key', type: 'varchar' },
          { name: 'document_key', type: 'varchar' },
          { name: 'state', type: 'varchar', default: "'need'" },
          { name: 'client_updated_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createIndex(
      'document_marks',
      new TableIndex({
        name: 'idx_document_marks_unique',
        columnNames: ['user_id', 'item_key', 'document_key'],
        isUnique: true,
      }),
    );

    await queryRunner.createForeignKey(
      'document_marks',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedColumnNames: ['id'],
        referencedTableName: 'users',
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'pack_chunks',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'gen_random_uuid()' },
          { name: 'pack_version_id', type: 'uuid' },
          { name: 'item_key', type: 'varchar' },
          { name: 'language', type: 'varchar', length: '5' },
          { name: 'text', type: 'text' },
          { name: 'embedding', type: 'vector', isNullable: true },
          { name: 'search_vector', type: 'tsvector' },
        ],
      }),
      true,
    );

    await queryRunner.createIndex(
      'pack_chunks',
      new TableIndex({
        name: 'idx_pack_chunks_version_item_lang',
        columnNames: ['pack_version_id', 'item_key', 'language'],
      }),
    );

    await queryRunner.createIndex(
      'pack_chunks',
      new TableIndex({
        name: 'idx_pack_chunks_search_vector',
        columnNames: ['search_vector'],
      }),
    );

    // Create GIN index for tsvector column
    await queryRunner.query(`CREATE INDEX idx_pack_chunks_search_vector_gin ON pack_chunks USING gin (search_vector)`);

    await queryRunner.createForeignKey(
      'pack_chunks',
      new TableForeignKey({
        columnNames: ['pack_version_id'],
        referencedColumnNames: ['id'],
        referencedTableName: 'country_pack_versions',
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'chat_logs',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'gen_random_uuid()' },
          { name: 'user_id', type: 'uuid' },
          { name: 'question', type: 'text' },
          { name: 'answer', type: 'text' },
          { name: 'sources', type: 'jsonb' },
          { name: 'refused', type: 'boolean', default: false },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'chat_logs',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedColumnNames: ['id'],
        referencedTableName: 'users',
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'refresh_tokens',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'gen_random_uuid()' },
          { name: 'user_id', type: 'uuid' },
          { name: 'token_hash', type: 'varchar' },
          { name: 'expires_at', type: 'timestamptz' },
          { name: 'revoked_at', type: 'timestamptz', isNullable: true },
        ],
      }),
      true,
    );

    await queryRunner.createIndex(
      'refresh_tokens',
      new TableIndex({
        name: 'idx_refresh_tokens_user_id',
        columnNames: ['user_id'],
      }),
    );

    await queryRunner.createForeignKey(
      'refresh_tokens',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedColumnNames: ['id'],
        referencedTableName: 'users',
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'analytics_events',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'gen_random_uuid()' },
          { name: 'user_id', type: 'uuid', isNullable: true },
          { name: 'event_name', type: 'varchar' },
          { name: 'props', type: 'jsonb' },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'analytics_events',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedColumnNames: ['id'],
        referencedTableName: 'users',
        onDelete: 'SET NULL',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('analytics_events');
    await queryRunner.dropTable('refresh_tokens');
    await queryRunner.dropTable('chat_logs');
    await queryRunner.dropTable('pack_chunks');
    await queryRunner.dropTable('document_marks');
    await queryRunner.dropTable('timeline_items');
    await queryRunner.dropTable('country_pack_versions');
    await queryRunner.dropTable('user_profiles');
    await queryRunner.dropTable('users');
  }
}