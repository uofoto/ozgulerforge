import { randomUUID } from "node:crypto";
import type { Express, Request, Response } from "express";
import express from "express";
import { addPhoto } from "./gardenDb";
import { sdk } from "./_core/sdk";
import { storagePutPrivate } from "./storage";
import { isValidGardenDate } from "@shared/garden-date";

const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const MIME_TO_EXTENSION: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
export function registerGardenPhotoRoutes(app: Express) {
  const parseImage = express.raw({ type: "image/*", limit: MAX_PHOTO_BYTES });
  app.post("/api/garden/photos/upload", (req: Request, res: Response, next) => {
    parseImage(req, res, error => {
      if (!error) return next();
      const status = (error as { status?: number }).status === 413 ? 413 : 400;
      res.status(status).json({ error: status === 413 ? "Fotoğraf 8 MB sınırını aşıyor." : "Fotoğraf isteği okunamadı." });
    });
  }, async (req: Request, res: Response) => {
    try {
      const mime = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
      const extension = MIME_TO_EXTENSION[mime];
      if (!extension || !Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: "JPEG, PNG veya WebP biçiminde bir fotoğraf seçin." });
        return;
      }
      if (req.body.length > MAX_PHOTO_BYTES) {
        res.status(413).json({ error: "Fotoğraf 8 MB sınırını aşıyor." });
        return;
      }
      const user = await sdk.authenticateRequest(req);
      if (!Number.isSafeInteger(user.id) || user.id < 1) {
        res.status(403).json({ error: "Bu işlem için oturum açmanız gerekir." });
        return;
      }
      const photoDate = String(req.headers["x-photo-date"] || "");
      if (!isValidGardenDate(photoDate)) {
        res.status(400).json({ error: "Geçerli bir fotoğraf tarihi seçin." });
        return;
      }
      const caption = String(req.headers["x-photo-caption"] || "").trim().slice(0, 180) || undefined;
      const plantName = String(req.headers["x-photo-plant"] || "").trim().slice(0, 100) || undefined;
      const keyBase = `gardens/${user.id}/${randomUUID()}.${extension}`;
      const stored = await storagePutPrivate(keyBase, req.body, mime);
      await addPhoto(user.id, { storageKey: stored.key, photoDate, caption, plantName });
      res.status(201).json({ success: true });
    } catch {
      res.status(500).json({ error: "Fotoğraf yüklenemedi. Lütfen tekrar deneyin." });
    }
  });
}
