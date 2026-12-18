import { MigrationInterface, QueryRunner } from "typeorm";

export class Init1797615958087 implements MigrationInterface {
    name = 'Init1797615958087'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "users" ("id" text NOT NULL, "login" text NOT NULL, "password_hash" text NOT NULL, "full_name" text, "birth_date" date, "location" text, "avatar_url" text, "about" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_2d443082eccd5198f95f2a36e2c" UNIQUE ("login"), CONSTRAINT "CHK_2869c24bae8a841074f6ada22f" CHECK (length(full_name) <= 256), CONSTRAINT "CHK_72aa22ce8b4b230d0cce76b9ec" CHECK (length(location) <= 256), CONSTRAINT "CHK_7cade60fd66883b721043d4aa0" CHECK (length(about) <= 4096), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "roles" ("id" SERIAL NOT NULL, "name" text NOT NULL, CONSTRAINT "UQ_648e3f5447f725579d7d4ffdfb7" UNIQUE ("name"), CONSTRAINT "PK_c1433d71a4838793a49dcad46ab" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "user_roles" ("user_id" text NOT NULL, "role_id" integer NOT NULL, CONSTRAINT "PK_23ed6f04fe43066df08379fd034" PRIMARY KEY ("user_id", "role_id"))`);
        await queryRunner.query(`CREATE TABLE "invitation_tokens" ("id" SERIAL NOT NULL, "token_hash" text NOT NULL, "created_by" text NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "used_at" TIMESTAMP WITH TIME ZONE, "used_by_login" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_7458a4948d9f84e7ed93dabf25f" UNIQUE ("token_hash"), CONSTRAINT "PK_b47dac3f2b9bfbd2e7b4f4e8706" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_invitation_tokens_token_hash" ON "invitation_tokens"  ("token_hash") `);
        await queryRunner.query(`CREATE INDEX "idx_invitation_tokens_expires_at" ON "invitation_tokens"  ("expires_at") `);
        await queryRunner.query(`CREATE TABLE "posts" ("id" text NOT NULL, "owner_id" text NOT NULL, "author" text, "status" text NOT NULL DEFAULT 'draft', "visibility" text NOT NULL DEFAULT 'private', "thumbnail_url" text, "slug" text NOT NULL, "title" text NOT NULL, "annotation" text, "content" text NOT NULL, "content_type" text NOT NULL DEFAULT 'md', "attachments" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_54ddf9075260407dcfdd7248577" UNIQUE ("slug"), CONSTRAINT "CHK_24270d8599bb80c628c55a1d82" CHECK (status IN ('draft', 'published')), CONSTRAINT "CHK_47668b5bca9480b507051e4518" CHECK (visibility IN ('public', 'registered', 'private')), CONSTRAINT "CHK_ce553f5ef220ebe9a03e4b63bf" CHECK (content_type IN ('html', 'md')), CONSTRAINT "PK_2829ac61eff60fcec60d7274b9e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_posts_owner_id" ON "posts"  ("owner_id") `);
        await queryRunner.query(`CREATE TABLE "tags" ("name" text NOT NULL, CONSTRAINT "PK_d90243459a697eadb8ad56e9092" PRIMARY KEY ("name"))`);
        await queryRunner.query(`CREATE TABLE "post_tags" ("post_id" text NOT NULL, "tag_name" text NOT NULL, CONSTRAINT "PK_a224e66a0699e5e1aeb1b4429cc" PRIMARY KEY ("post_id", "tag_name"))`);
        await queryRunner.query(`CREATE INDEX "idx_post_tags_tag_name" ON "post_tags"  ("tag_name") `);
        await queryRunner.query(`CREATE TABLE "refresh_tokens" ("id" SERIAL NOT NULL, "token_hash" text NOT NULL, "user_id" text NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_a7838d2ba25be1342091b6695f1" UNIQUE ("token_hash"), CONSTRAINT "PK_7d8bee0204106019488c4c50ffa" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_refresh_tokens_token_hash" ON "refresh_tokens"  ("token_hash") `);
        await queryRunner.query(`CREATE INDEX "idx_refresh_tokens_user_id" ON "refresh_tokens"  ("user_id") `);
        await queryRunner.query(`CREATE TABLE "user_s3_configs" ("id" text NOT NULL, "user_id" text NOT NULL, "config_name" text NOT NULL, "s3_access_key" text NOT NULL, "s3_access_secret" text NOT NULL, "s3_endpoint" text, "s3_region" text, "s3_bucket" text NOT NULL, "s3_public_end_point" text NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_c73e83c6e05079e93ce2a3b63b8" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_user_s3_configs_user_id" ON "user_s3_configs"  ("user_id") `);
        await queryRunner.query(`ALTER TABLE "user_roles" ADD CONSTRAINT "FK_87b8888186ca9769c960e926870" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "user_roles" ADD CONSTRAINT "FK_b23c65e50a758245a33ee35fda1" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "invitation_tokens" ADD CONSTRAINT "FK_7ff9a0c2f64360a860630780f8c" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "posts" ADD CONSTRAINT "FK_b1af88132324949129771c184af" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "post_tags" ADD CONSTRAINT "FK_5df4e8dc2cb3e668b962362265d" FOREIGN KEY ("post_id") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "post_tags" ADD CONSTRAINT "FK_400e719fd738123e7bcdae675a3" FOREIGN KEY ("tag_name") REFERENCES "tags"("name") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "refresh_tokens" ADD CONSTRAINT "FK_3ddc983c5f7bcf132fd8732c3f4" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "user_s3_configs" ADD CONSTRAINT "FK_971f3b28ed6622c0eff6c3eb469" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`INSERT INTO "roles" ("name") VALUES ('admin'), ('author'), ('reader')`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user_s3_configs" DROP CONSTRAINT "FK_971f3b28ed6622c0eff6c3eb469"`);
        await queryRunner.query(`ALTER TABLE "refresh_tokens" DROP CONSTRAINT "FK_3ddc983c5f7bcf132fd8732c3f4"`);
        await queryRunner.query(`ALTER TABLE "post_tags" DROP CONSTRAINT "FK_400e719fd738123e7bcdae675a3"`);
        await queryRunner.query(`ALTER TABLE "post_tags" DROP CONSTRAINT "FK_5df4e8dc2cb3e668b962362265d"`);
        await queryRunner.query(`ALTER TABLE "posts" DROP CONSTRAINT "FK_b1af88132324949129771c184af"`);
        await queryRunner.query(`ALTER TABLE "invitation_tokens" DROP CONSTRAINT "FK_7ff9a0c2f64360a860630780f8c"`);
        await queryRunner.query(`ALTER TABLE "user_roles" DROP CONSTRAINT "FK_b23c65e50a758245a33ee35fda1"`);
        await queryRunner.query(`ALTER TABLE "user_roles" DROP CONSTRAINT "FK_87b8888186ca9769c960e926870"`);
        await queryRunner.query(`DROP INDEX "public"."idx_user_s3_configs_user_id"`);
        await queryRunner.query(`DROP TABLE "user_s3_configs"`);
        await queryRunner.query(`DROP INDEX "public"."idx_refresh_tokens_user_id"`);
        await queryRunner.query(`DROP INDEX "public"."idx_refresh_tokens_token_hash"`);
        await queryRunner.query(`DROP TABLE "refresh_tokens"`);
        await queryRunner.query(`DROP INDEX "public"."idx_post_tags_tag_name"`);
        await queryRunner.query(`DROP TABLE "post_tags"`);
        await queryRunner.query(`DROP TABLE "tags"`);
        await queryRunner.query(`DROP INDEX "public"."idx_posts_owner_id"`);
        await queryRunner.query(`DROP TABLE "posts"`);
        await queryRunner.query(`DROP INDEX "public"."idx_invitation_tokens_expires_at"`);
        await queryRunner.query(`DROP INDEX "public"."idx_invitation_tokens_token_hash"`);
        await queryRunner.query(`DROP TABLE "invitation_tokens"`);
        await queryRunner.query(`DROP TABLE "user_roles"`);
        await queryRunner.query(`DROP TABLE "roles"`);
        await queryRunner.query(`DROP TABLE "users"`);
    }

}
