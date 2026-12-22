import { Router, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { Attachment } from '../models';
import { AuthRequest, authenticate } from '../middleware/auth';
import { validateObjectId } from '../middleware/validate';
import { createAuditLog } from '../utils/audit';

const router = Router();

// Ensure upload directory exists
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    cb(null, `${uniqueSuffix}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
});

/**
 * POST /api/attachments/upload
 * Upload a receipt / invoice document / project agreement
 */
router.post(
  '/upload',
  authenticate,
  upload.single('file'),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'No file uploaded' });
        return;
      }

      const { entityType, entityId } = req.body;
      if (!entityType || !entityId) {
        res.status(400).json({ error: 'entityType and entityId are required' });
        return;
      }

      const attachment = await Attachment.create({
        orgId: req.orgId,
        entityType,
        entityId,
        filename: req.file.filename,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        url: `/uploads/${req.file.filename}`,
        uploadedBy: req.user!._id,
      });

      await createAuditLog({
        orgId: req.orgId!,
        userId: req.user!._id,
        entityType: 'attachment',
        entityId: attachment._id,
        action: 'create',
        changes: { originalName: { to: attachment.originalName }, entityType: { to: entityType } },
      });

      res.status(201).json({ attachment });
    } catch (error) {
      console.error('File upload error:', error);
      res.status(500).json({ error: 'Failed to upload attachment' });
    }
  }
);

/**
 * GET /api/attachments
 * List attachments for an entity (e.g. transaction, invoice)
 */
router.get(
  '/',
  authenticate,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { entityType, entityId } = req.query as { entityType?: string; entityId?: string };
      const filter: any = { orgId: req.orgId };
      if (entityType) filter.entityType = entityType;
      if (entityId) filter.entityId = entityId;

      const attachments = await Attachment.find(filter)
        .populate('uploadedBy', 'name email')
        .sort({ createdAt: -1 })
        .lean();

      res.json({ attachments });
    } catch (error) {
      console.error('Fetch attachments error:', error);
      res.status(500).json({ error: 'Failed to fetch attachments' });
    }
  }
);

/**
 * DELETE /api/attachments/:id
 */
router.delete(
  '/:id',
  authenticate,
  validateObjectId('id'),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const attachment = await Attachment.findOne({ _id: req.params.id, orgId: req.orgId });
      if (!attachment) {
        res.status(404).json({ error: 'Attachment not found' });
        return;
      }

      const filePath = path.join(uploadDir, attachment.filename);
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (e) {
          console.warn('Could not delete physical file:', filePath);
        }
      }

      await attachment.deleteOne();

      await createAuditLog({
        orgId: req.orgId!,
        userId: req.user!._id,
        entityType: 'attachment',
        entityId: attachment._id,
        action: 'delete',
        changes: { originalName: { from: attachment.originalName } },
      });

      res.json({ message: 'Attachment deleted successfully' });
    } catch (error) {
      console.error('Delete attachment error:', error);
      res.status(500).json({ error: 'Failed to delete attachment' });
    }
  }
);

export default router;
