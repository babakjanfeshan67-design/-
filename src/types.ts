/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface AppConfig {
  botToken: string;
  folderId: string;
  authType: "service_account" | "user_oauth"; // Active auth provider
  serviceAccount: string; // JSON string of the service account
  oauthClientId?: string;
  oauthClientSecret?: string;
  oauthTokens?: {
    access_token: string;
    refresh_token?: string;
    expiry_date?: number;
  };
  telegramSession?: string;
  floodWaitUntil?: number;
}

export interface TransferStats {
  totalFiles: number;
  totalBytes: number;
  activeCount: number;
}

export interface TransferItem {
  id: string;
  name: string;
  size: number;
  progress: number; // 0 to 100
  speed: string; // e.g., "5.2 MB/s"
  status: "downloading" | "uploading" | "completed" | "failed";
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LogLine {
  id: string;
  timestamp: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
}

export interface BotStatus {
  isRunning: boolean;
  telegramConnected: boolean;
  driveConnected: boolean;
  clientEmail: string;
  configLoaded: boolean;
  folderName?: string;
  authType?: "service_account" | "user_oauth";
  hasOauthTokens?: boolean;
}

export interface DiagnosticItem {
  id: string;
  name: string;
  status: "success" | "warning" | "error";
  message: string;
  remedy: string;
}

