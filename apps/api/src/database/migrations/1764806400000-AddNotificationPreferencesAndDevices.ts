import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm';

export class AddNotificationPreferencesAndDevices1764806400000 implements MigrationInterface {
  name = 'AddNotificationPreferencesAndDevices1764806400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
      ADD COLUMN notif_overdue boolean NOT NULL DEFAULT true,
      ADD COLUMN notif_due_soon boolean NOT NULL DEFAULT true,
      ADD COLUMN notif_announcements boolean NOT NULL DEFAULT true
    `);

    await queryRunner.createTable(new Table({
      name: 'notification_devices',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'gen_random_uuid()' },
        { name: 'user_id', type: 'uuid' },
        { name: 'device_id', type: 'varchar' },
        { name: 'token', type: 'varchar', isUnique: true },
        { name: 'platform', type: 'varchar', length: '16' },
        { name: 'active', type: 'boolean', default: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
      ],
      uniques: [{ name: 'uq_notification_devices_device_id', columnNames: ['device_id'] }],
    }));
    await queryRunner.createForeignKey('notification_devices', new TableForeignKey({
      columnNames: ['user_id'],
      referencedColumnNames: ['id'],
      referencedTableName: 'users',
      onDelete: 'CASCADE',
    }));
    await queryRunner.createIndex('notification_devices', new TableIndex({
      name: 'idx_notification_devices_user_active',
      columnNames: ['user_id', 'active'],
    }));

    await queryRunner.createTable(new Table({
      name: 'notification_deliveries',
      columns: [
        { name: 'delivery_key', type: 'varchar', length: '255', isPrimary: true },
        { name: 'sent_at', type: 'timestamptz', default: 'now()' },
      ],
    }));
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('notification_deliveries');
    await queryRunner.dropTable('notification_devices');
    await queryRunner.query(`
      ALTER TABLE users
      DROP COLUMN notif_overdue,
      DROP COLUMN notif_due_soon,
      DROP COLUMN notif_announcements
    `);
  }
}