import { MigrationInterface, QueryRunner, Table, TableForeignKey } from 'typeorm';

export class AddDocumentAttachments1700000000001 implements MigrationInterface {
  name = 'AddDocumentAttachments1700000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'document_attachments',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'gen_random_uuid()' },
          { name: 'user_id', type: 'uuid' },
          { name: 'item_key', type: 'varchar' },
          { name: 'doc_key', type: 'varchar' },
          { name: 'file_path', type: 'varchar' },
          { name: 'mime_type', type: 'varchar', default: "'image/jpeg'" },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'document_attachments',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedColumnNames: ['id'],
        referencedTableName: 'users',
        onDelete: 'CASCADE',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('document_attachments');
  }
}
