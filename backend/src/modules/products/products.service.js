import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

const FREE_MONTHLY_LIMIT = 10;
const LIMA_TIME_ZONE = 'America/Lima';

const productInclude = () => {
  const now = new Date();
  return {
    photos: { select: { id: true, url: true } },
    vet: {
      select: {
        id: true,
        businessName: true,
        address: true,
        phone: true,
        status: true
      }
    },
    promotions: {
      where: {
        status: 'ACTIVE',
        startsAt: { lte: now },
        endsAt: { gt: now }
      },
      select: { id: true }
    }
  };
};

const productToApi = (product) => {
  if (!product) throw new AppError(404, 'Producto no encontrado');
  const { promotions, ...data } = product;
  return { ...data, promocionado: promotions.length > 0 };
};

const getLimaMonthRange = (now) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: LIMA_TIME_ZONE,
    year: 'numeric',
    month: 'numeric'
  }).formatToParts(now);
  const year = Number(parts.find((part) => part.type === 'year').value);
  const month = Number(parts.find((part) => part.type === 'month').value);
  return {
    start: new Date(Date.UTC(year, month - 1, 1, 5)),
    end: new Date(Date.UTC(year, month, 1, 5))
  };
};

const assertVerifiedVet = async (transaction, userId) => {
  const vet = await transaction.veterinarian.findUnique({
    where: { userId },
    select: { id: true, status: true }
  });
  if (!vet) throw new AppError(403, 'La cuenta no tiene un perfil de veterinaria');
  if (vet.status !== 'VERIFIED') throw new AppError(403, 'La veterinaria debe estar verificada');
  return vet;
};

export const getQuota = async (user) => {
  const vet = await prisma.veterinarian.findUnique({
    where: { userId: user.id },
    select: { id: true, status: true }
  });
  if (!vet) throw new AppError(403, 'La cuenta no tiene un perfil de veterinaria');
  const now = new Date();
  const { start, end } = getLimaMonthRange(now);
  const [activePlan, used] = await Promise.all([
    prisma.plan.findFirst({
      where: {
        vetId: vet.id,
        active: true,
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gt: now } }]
      },
      orderBy: { monthlyLimit: 'desc' },
      select: { monthlyLimit: true }
    }),
    prisma.product.count({
      where: { vetId: vet.id, publishedAt: { gte: start, lt: end } }
    })
  ]);
  const limit = Math.max(FREE_MONTHLY_LIMIT, activePlan?.monthlyLimit ?? 0);
  return {
    used,
    limit,
    remaining: Math.max(0, limit - used),
    monthStartsAt: start,
    monthEndsAt: end,
    timezone: LIMA_TIME_ZONE
  };
};

const assertProductOwner = (product, user) => {
  if (product.vet.userId !== user.id && !['MODERATOR', 'ADMIN'].includes(user.role)) {
    throw new AppError(403, 'No tienes permiso para gestionar este producto');
  }
};

const setPhotos = (photoUrls) => ({
  deleteMany: {},
  create: photoUrls.map((url) => ({ url }))
});

export const list = async ({ category, vetId } = {}) => {
  const products = await prisma.product.findMany({
    where: {
      status: 'ACTIVE',
      vet: { status: 'VERIFIED' },
      ...(category ? { category: { equals: category, mode: 'insensitive' } } : {}),
      ...(vetId ? { vetId } : {})
    },
    include: productInclude(),
    orderBy: { publishedAt: 'desc' }
  });
  return products
    .map(productToApi)
    .sort((first, second) => Number(second.promocionado) - Number(first.promocionado));
};

export const listMine = async (user) => {
  const vet = await prisma.veterinarian.findUnique({
    where: { userId: user.id },
    select: { id: true }
  });
  if (!vet) throw new AppError(403, 'La cuenta no tiene un perfil de veterinaria');
  const products = await prisma.product.findMany({
    where: { vetId: vet.id },
    include: productInclude(),
    orderBy: { publishedAt: 'desc' }
  });
  return products.map(productToApi);
};

export const getById = async (id) => {
  const product = await prisma.product.findUnique({
    where: { id },
    include: productInclude()
  });
  if (!product || product.status !== 'ACTIVE' || product.vet.status !== 'VERIFIED') {
    throw new AppError(404, 'Producto no encontrado');
  }
  return productToApi(product);
};

export const create = async (data, user) => prisma.$transaction(async (transaction) => {
  const vet = await assertVerifiedVet(transaction, user.id);
  await transaction.$queryRaw`
    SELECT "id" FROM "Veterinarian" WHERE "id" = ${vet.id} FOR UPDATE
  `;

  const now = new Date();
  const { start, end } = getLimaMonthRange(now);
  const [activePlan, publishedThisMonth] = await Promise.all([
    transaction.plan.findFirst({
      where: {
        vetId: vet.id,
        active: true,
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gt: now } }]
      },
      orderBy: { monthlyLimit: 'desc' },
      select: { monthlyLimit: true }
    }),
    transaction.product.count({
      where: { vetId: vet.id, publishedAt: { gte: start, lt: end } }
    })
  ]);
  const monthlyLimit = Math.max(FREE_MONTHLY_LIMIT, activePlan?.monthlyLimit ?? 0);
  if (publishedThisMonth >= monthlyLimit) {
    throw new AppError(409, `Se alcanzó el límite de ${monthlyLimit} productos para este mes`);
  }

  const product = await transaction.product.create({
    data: {
      vetId: vet.id,
      name: data.name,
      description: data.description,
      price: data.price,
      category: data.category,
      ...(data.photoUrls.length ? {
        photos: { create: data.photoUrls.map((url) => ({ url })) }
      } : {})
    },
    include: productInclude()
  });
  return productToApi(product);
});

export const update = async (id, data, user) => prisma.$transaction(async (transaction) => {
  const product = await transaction.product.findUnique({
    where: { id },
    include: { vet: { select: { userId: true } } }
  });
  if (!product) throw new AppError(404, 'Producto no encontrado');
  assertProductOwner(product, user);

  const { photoUrls, ...fields } = data;
  const updated = await transaction.product.update({
    where: { id },
    data: {
      ...fields,
      ...(photoUrls !== undefined ? { photos: setPhotos(photoUrls) } : {})
    },
    include: productInclude()
  });
  return productToApi(updated);
});

export const deactivate = async (id, user) => {
  const product = await prisma.product.findUnique({
    where: { id },
    include: { vet: { select: { userId: true } } }
  });
  if (!product) throw new AppError(404, 'Producto no encontrado');
  assertProductOwner(product, user);
  await prisma.product.update({ where: { id }, data: { status: 'INACTIVE' } });
};
