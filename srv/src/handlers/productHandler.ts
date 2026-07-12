import { PrismaClient, Prisma } from '@prisma/client';

// Result types for raw SQL queries
interface ProductSearchResult {
  id: string;
  code: string;
  name: string;
  description: string | null;
  price: number | null;
  stock: number | null;
  reservedStock: number | null;
  name_sim: number;
}

interface PlanogramResult {
  productCode: string;
  productName: string;
  storeName: string;
  segment: string | null;
  shelf: string | null;
  position: number | null;
  facing: number | null;
}

interface PromotionResult {
  id: string;
  title: string;
  description: string | null;
  discount: number | null;
  startDate: Date;
  endDate: Date;
  productCode: string;
  productName: string;
  storeName: string;
}

/**
 * Fuzzy product search using pg_trgm trigram similarity.
 * Matches against product name, description, and code.
 * Blueprint §4.4 — productHandler.ts pattern
 */
export async function fuzzySearchProducts(
  prisma: PrismaClient,
  query: string,
  storeId?: string,
  top: number = 20
): Promise<ProductSearchResult[]> {
  const searchQuery = query.trim();
  const likePattern = `%${searchQuery}%`;

  if (storeId) {
    return prisma.$queryRaw<ProductSearchResult[]>`
      SELECT
        p.id, p.code, p.name, p.description,
        sp.price, sp.stock, sp."reservedStock",
        similarity(p.name, ${searchQuery}) AS name_sim
      FROM "Product" p
      LEFT JOIN "StockAndPrice" sp ON sp."productId" = p.id AND sp."storeId" = ${storeId}
      WHERE
        p.name   % ${searchQuery}
        OR p.description ILIKE ${likePattern}
        OR p.code ILIKE ${likePattern}
      ORDER BY name_sim DESC, sp.stock DESC
      LIMIT ${top};
    `;
  }

  return prisma.$queryRaw<ProductSearchResult[]>`
    SELECT
      p.id, p.code, p.name, p.description,
      sp.price, sp.stock, sp."reservedStock",
      similarity(p.name, ${searchQuery}) AS name_sim
    FROM "Product" p
    LEFT JOIN "StockAndPrice" sp ON sp."productId" = p.id
    WHERE
      p.name   % ${searchQuery}
      OR p.description ILIKE ${likePattern}
      OR p.code ILIKE ${likePattern}
    ORDER BY name_sim DESC, sp.stock DESC
    LIMIT ${top};
  `;
}

/**
 * Get planogram (shelf placement) data for a product.
 */
export async function getPlanogram(
  prisma: PrismaClient,
  productCode: string,
  storeCode?: string
): Promise<PlanogramResult[]> {
  const where: any = {
    product: { code: productCode },
  };
  if (storeCode) {
    where.store = { code: storeCode };
  }

  const planograms = await prisma.planogram.findMany({
    where,
    include: {
      product: { select: { code: true, name: true } },
      store: { select: { name: true } },
    },
  });

  return planograms.map((p) => ({
    productCode: p.product.code,
    productName: p.product.name,
    storeName: p.store.name,
    segment: p.segment,
    shelf: p.shelf,
    position: p.position,
    facing: p.facing,
  }));
}

/**
 * Get active promotions, optionally filtered by store or product.
 */
export async function getActivePromotions(
  prisma: PrismaClient,
  storeCode?: string,
  productCode?: string
): Promise<PromotionResult[]> {
  const now = new Date();
  const where: any = {
    startDate: { lte: now },
    endDate: { gte: now },
  };

  if (storeCode) {
    where.store = { code: storeCode };
  }
  if (productCode) {
    where.product = { code: productCode };
  }

  const promotions = await prisma.promotion.findMany({
    where,
    include: {
      product: { select: { code: true, name: true } },
      store: { select: { name: true } },
    },
    orderBy: { endDate: 'asc' },
  });

  return promotions.map((p) => ({
    id: p.id,
    title: p.title,
    description: p.description,
    discount: p.discount,
    startDate: p.startDate,
    endDate: p.endDate,
    productCode: p.product.code,
    productName: p.product.name,
    storeName: p.store.name,
  }));
}

/**
 * Get stock levels for products, optionally filtered by store.
 * Used by the analytics agent for inventory alerts.
 */
export async function getStockLevels(
  prisma: PrismaClient,
  storeCode?: string,
  lowStockThreshold: number = 10
) {
  const where: any = {};
  if (storeCode) {
    where.store = { code: storeCode };
  }

  const stockAndPrices = await prisma.stockAndPrice.findMany({
    where,
    include: {
      product: { select: { code: true, name: true } },
      store: { select: { code: true, name: true } },
    },
    orderBy: { stock: 'asc' },
  });

  return stockAndPrices.map((sp) => ({
    productCode: sp.product.code,
    productName: sp.product.name,
    storeCode: sp.store.code,
    storeName: sp.store.name,
    price: sp.price,
    stock: sp.stock,
    reservedStock: sp.reservedStock,
    isLowStock: sp.stock <= lowStockThreshold,
  }));
}
