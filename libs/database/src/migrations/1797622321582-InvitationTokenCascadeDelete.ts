import { MigrationInterface, QueryRunner } from "typeorm";

export class InvitationTokenCascadeDelete1797622321582 implements MigrationInterface {
    name = 'InvitationTokenCascadeDelete1797622321582'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "invitation_tokens" DROP CONSTRAINT "FK_7ff9a0c2f64360a860630780f8c"`);
        await queryRunner.query(`ALTER TABLE "invitation_tokens" ADD CONSTRAINT "FK_7ff9a0c2f64360a860630780f8c" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "invitation_tokens" DROP CONSTRAINT "FK_7ff9a0c2f64360a860630780f8c"`);
        await queryRunner.query(`ALTER TABLE "invitation_tokens" ADD CONSTRAINT "FK_7ff9a0c2f64360a860630780f8c" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

}
