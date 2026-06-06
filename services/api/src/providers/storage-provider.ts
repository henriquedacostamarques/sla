import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { AppConfig } from "../config.js";
import type { StorageProvider, UploadDescriptor } from "../types.js";

export class LocalStorageProvider implements StorageProvider {
  constructor(private readonly bucket = "raw-assets") {}

  async createSignedUpload(args: {
    assetKind: "protocol_document" | "vision_input";
    fileName: string;
    contentType: string;
  }): Promise<UploadDescriptor> {
    const objectPath = `${args.assetKind}/${new Date().toISOString().slice(0, 10)}/${randomUUID()}-${args.fileName}`;

    return {
      bucket: this.bucket,
      object_path: objectPath,
      upload_url: `/storage/v1/object/${this.bucket}/${objectPath}`,
      expires_in_seconds: 900,
      content_type: args.contentType,
    };
  }
}

export class SupabaseStorageProvider implements StorageProvider {
  private readonly client;

  constructor(
    supabaseUrl: string,
    serviceRoleKey: string,
    private readonly bucket: string,
  ) {
    this.client = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  async createSignedUpload(args: {
    assetKind: "protocol_document" | "vision_input";
    fileName: string;
    contentType: string;
  }): Promise<UploadDescriptor> {
    const objectPath = `${args.assetKind}/${new Date().toISOString().slice(0, 10)}/${randomUUID()}-${args.fileName}`;

    const { data, error } = await this.client.storage
      .from(this.bucket)
      .createSignedUploadUrl(objectPath);

    if (error || !data) {
      throw error ?? new Error("Supabase did not return a signed upload URL.");
    }

    return {
      bucket: this.bucket,
      object_path: data.path,
      upload_url: data.signedUrl,
      expires_in_seconds: 7200,
      content_type: args.contentType,
      upload_token: data.token,
    };
  }
}

export function buildStorageProvider(config: AppConfig): StorageProvider {
  if (
    config.STORAGE_PROVIDER === "supabase" &&
    config.SUPABASE_URL &&
    config.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return new SupabaseStorageProvider(
      config.SUPABASE_URL,
      config.SUPABASE_SERVICE_ROLE_KEY,
      config.SUPABASE_STORAGE_BUCKET,
    );
  }

  return new LocalStorageProvider(config.SUPABASE_STORAGE_BUCKET);
}
