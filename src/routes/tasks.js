const { Router } = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = Router();

const createSchema = z.object({
  body: z.object({
    title: z.string().min(1),
    description: z.string().optional(),
    status: z.enum(['TODO', 'IN_PROGRESS', 'DONE']).optional(),
    priority: z.coerce.number().int().min(1).max(5).optional(),
    projectId: z.coerce.number().int(),
  }),
});

const updateSchema = z.object({
  body: z.object({
    title: z.string().min(1).optional(),
    description: z.string().optional(),
    status: z.enum(['TODO', 'IN_PROGRESS', 'DONE']).optional(),
    priority: z.coerce.number().int().min(1).max(5).optional(),
  }),
});

const listSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    status: z.enum(['TODO', 'IN_PROGRESS', 'DONE']).optional(),
    projectId: z.coerce.number().int().optional(),
  }),
});

router.get('/', auth, validate(listSchema), async (req, res, next) => {
  try {
    const { page, limit, status, projectId } = req.validated.query;
    const where = {
      ...(req.user.role !== 'ADMIN' ? { creatorId: req.user.sub } : {}),
      ...(status ? { status } : {}),
      ...(projectId ? { projectId } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.task.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.task.count({ where }),
    ]);

    res.json({
      success: true,
      data: items,
      meta: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (e) {
    next(e);
  }
});

router.post('/', auth, validate(createSchema), async (req, res, next) => {
  try {
    const { projectId, ...rest } = req.validated.body;
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) {
      return res.status(404).json({ success: false, error: 'Проект не найден' });
    }
    if (project.ownerId !== req.user.sub && req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, error: 'Нет доступа к проекту' });
    }

    const task = await prisma.task.create({
      data: { ...rest, projectId, creatorId: req.user.sub },
    });
    res.status(201).json({ success: true, data: task });
  } catch (e) {
    next(e);
  }
});

router.patch('/:id', auth, validate(updateSchema), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) return res.status(404).json({ success: false, error: 'Не найдено' });
    if (task.creatorId !== req.user.sub && req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, error: 'Нет прав' });
    }

    const updated = await prisma.task.update({ where: { id }, data: req.validated.body });
    res.json({ success: true, data: updated });
  } catch (e) {
    next(e);
  }
});

router.delete('/:id', auth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) return res.status(404).json({ success: false, error: 'Не найдено' });
    if (task.creatorId !== req.user.sub && req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, error: 'Нет прав' });
    }

    await prisma.task.delete({ where: { id } });
    res.status(204).send();
  } catch (e) {
    next(e);
  }
});

module.exports = router;