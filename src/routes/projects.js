const { Router } = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const auth = require('../middleware/auth');
const rbac = require('../middleware/rbac');
const validate = require('../middleware/validate');

const router = Router();

const createSchema = z.object({
  body: z.object({
    title: z.string().min(1),
    description: z.string().optional(),
  }),
});

const updateSchema = z.object({
  body: z.object({
    title: z.string().min(1).optional(),
    description: z.string().optional(),
  }),
});

const listSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().optional(),
  }),
});

router.get('/', auth, validate(listSchema), async (req, res, next) => {
  try {
    const { page, limit, search } = req.validated.query;
    const where = {
      ...(req.user.role !== 'ADMIN' ? { ownerId: req.user.sub } : {}),
      ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.project.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.project.count({ where }),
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

router.get('/:id', auth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) {
      return res.status(404).json({ success: false, error: 'Проект не найден' });
    }
    if (project.ownerId !== req.user.sub && req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, error: 'Нет доступа к чужому проекту' });
    }
    res.json({ success: true, data: project });
  } catch (e) {
    next(e);
  }
});

router.post('/', auth, validate(createSchema), async (req, res, next) => {
  try {
    const project = await prisma.project.create({
      data: { ...req.validated.body, ownerId: req.user.sub },
    });
    res.status(201).json({ success: true, data: project });
  } catch (e) {
    next(e);
  }
});

router.patch('/:id', auth, validate(updateSchema), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) return res.status(404).json({ success: false, error: 'Не найдено' });
    if (project.ownerId !== req.user.sub && req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, error: 'Нет прав' });
    }

    const updated = await prisma.project.update({
      where: { id },
      data: req.validated.body,
    });
    res.json({ success: true, data: updated });
  } catch (e) {
    next(e);
  }
});

router.delete('/:id', auth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) return res.status(404).json({ success: false, error: 'Не найдено' });
    if (project.ownerId !== req.user.sub && req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, error: 'Нет прав' });
    }

    await prisma.project.delete({ where: { id } });
    res.status(204).send();
  } catch (e) {
    next(e);
  }
});

router.delete('/admin/:id', auth, rbac('ADMIN'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    await prisma.project.delete({ where: { id } });
    res.status(204).send();
  } catch (e) {
    next(e);
  }
});

module.exports = router;