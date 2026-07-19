import { Router } from 'express';
import { authRouter } from './auth.routes';
import { userRouter } from './user.routes';
import { expenseRouter } from './expense.routes';
import { personRouter } from './person.routes';
import { budgetRouter } from './budget.routes';
import { recurringRouter } from './recurring.routes';
import { categoryRouter } from './category.routes';
import { insightsRouter } from './insights.routes';
import { dataRouter } from './data.routes';
import { uploadsRouter } from './uploads.routes';
import { pushRouter } from './push.routes';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => res.json({ ok: true }));

apiRouter.use('/auth', authRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/expenses', expenseRouter);
apiRouter.use('/people', personRouter);
apiRouter.use('/budget', budgetRouter);
apiRouter.use('/recurring', recurringRouter);
apiRouter.use('/categories', categoryRouter);
apiRouter.use('/insights', insightsRouter);
apiRouter.use('/data', dataRouter);
apiRouter.use('/uploads', uploadsRouter);
apiRouter.use('/push', pushRouter);
