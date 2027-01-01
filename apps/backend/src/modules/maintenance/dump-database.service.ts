import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PostgresDataSourceOptions } from 'typeorm/driver/postgres/PostgresDataSourceOptions';
import { spawn } from 'node:child_process';

@Injectable()
export class DumpDatabaseService {

  constructor(
    private readonly dataSource: DataSource,
  ) {
    const options = this.dataSource.options as PostgresDataSourceOptions;
  }

  suggestFileName() {
    const options = this.dataSource.options as PostgresDataSourceOptions;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `backup-${options.database}-${timestamp}.dump`;
    return filename;
  }

  spawnDump() {
    const options = this.dataSource.options as PostgresDataSourceOptions;

    const pgDump = spawn(
      'pg_dump',
      [
        '-h', options.host || 'localhost',
        '-p', String(options.port || 5432),
        '-U', options.username,
        '-F', 'c',
        '-Z', '1',
        '--no-owner',
        '--no-acl',
        options.database,
      ], {
        env: {
          ...process.env,
          // use password plain
          PGPASSWORD: options.password as string,
        },
      },
    )

    return pgDump;
  }
}
