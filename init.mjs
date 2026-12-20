// Generate independent local credentials once, keeping them out of the repository.
import { randomBytes } from 'node:crypto';
import { writeFileSync, existsSync } from 'node:fs';
const secret = () => randomBytes(32).toString('hex');
if (!existsSync('.env')) {
  const pg = secret(), minio = secret();
  const env = {
    NEXTAUTH_URL:'http://127.0.0.1:3210', NEXTAUTH_SECRET:secret(), SALT:secret(), ENCRYPTION_KEY:secret(),
    POSTGRES_PASSWORD:pg, DATABASE_URL:'postgresql://postgres:'+pg+'@postgres:5432/postgres',
    CLICKHOUSE_PASSWORD:secret(), REDIS_AUTH:secret(), MINIO_ROOT_PASSWORD:minio,
    LANGFUSE_S3_EVENT_UPLOAD_SECRET_ACCESS_KEY:minio, LANGFUSE_S3_MEDIA_UPLOAD_SECRET_ACCESS_KEY:minio,
    LANGFUSE_S3_BATCH_EXPORT_SECRET_ACCESS_KEY:minio, TELEMETRY_ENABLED:false,
    LANGFUSE_AI_GATEWAY_ENABLED:false, LANGFUSE_DISABLE_SIGNUP_ONBOARDING:true,
    LANGFUSE_INIT_ORG_ID:'zuse-local', LANGFUSE_INIT_ORG_NAME:'Zuse',
    LANGFUSE_INIT_PROJECT_ID:'zuse-evals', LANGFUSE_INIT_PROJECT_NAME:'Zuse Evals',
    LANGFUSE_INIT_PROJECT_PUBLIC_KEY:'pk-lf-'+secret(), LANGFUSE_INIT_PROJECT_SECRET_KEY:'sk-lf-'+secret(),
    LANGFUSE_INIT_USER_EMAIL:'owner@zuse.local', LANGFUSE_INIT_USER_NAME:'Zuse Owner',
    LANGFUSE_INIT_USER_PASSWORD:secret().slice(0,24)+'Za9!'
  };
  writeFileSync('.env', Object.entries(env).map(([k,v])=>k+'='+v).join('\n')+'\n',{flag:'wx',mode:0o600});
}
