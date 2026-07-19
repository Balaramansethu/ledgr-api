import { Router } from 'express';
import { backupSchema } from '@ledgr/shared';
import { requireAuth, userId } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../lib/http';
import { buildBackupJson, buildExpensesCsv } from '../services/export.service';
import { restoreFromBackup } from '../services/import.service';

export const dataRouter = Router();
dataRouter.use(requireAuth);

const stamp = () => new Date().toISOString().slice(0, 10);

dataRouter.get(
  '/export/csv',
  asyncHandler(async (req, res) => {
    const csv = await buildExpensesCsv(userId(req));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="ledgr-expenses-${stamp()}.csv"`);
    res.send(csv);
  }),
);

dataRouter.get(
  '/export/backup',
  asyncHandler(async (req, res) => {
    const backup = await buildBackupJson(userId(req));
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="ledgr-backup-${stamp()}.json"`);
    res.send(JSON.stringify(backup));
  }),
);

dataRouter.post(
  '/import/backup',
  validate(backupSchema),
  asyncHandler(async (req, res) => {
    const count = await restoreFromBackup(userId(req), req.body);
    res.json({ count });
  }),
);
