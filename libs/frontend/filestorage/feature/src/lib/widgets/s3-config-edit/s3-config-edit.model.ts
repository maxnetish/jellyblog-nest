import { S3Config } from '@jellyblog/frontend/filestorage/data-access';

export interface S3ConfigEditInputs {
  config?: S3Config;
}

export interface S3ConfigEditOutputs {
  option: 'ok' | 'cancel';
  config?: S3Config | null;
}
