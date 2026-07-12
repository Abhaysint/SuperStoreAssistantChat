import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';

const prisma = new PrismaClient();

function readCSV(filename: string): any[] {
  const filePath = path.join(__dirname, 'data', filename);
  const content = fs.readFileSync(filePath, 'utf-8');
  return parse(content, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });
}

async function main() {
  console.log('🌱 Seeding database...');

  // ── 1. Categories ───────────────────────────────────────────
  const categories = readCSV('categories.csv');
  for (const cat of categories) {
    await prisma.category.upsert({
      where: { code: cat.code },
      update: {},
      create: {
        code: cat.code,
        name: cat.name,
        nameHi: cat.nameHi || null,
        nameDe: cat.nameDe || null,
      },
    });
  }
  console.log(`  ✅ ${categories.length} categories`);

  // ── 2. Stores ───────────────────────────────────────────────
  const stores = readCSV('stores.csv');
  for (const store of stores) {
    await prisma.store.upsert({
      where: { code: store.code },
      update: {},
      create: {
        code: store.code,
        name: store.name,
        type: store.type || null,
        location: store.location || null,
      },
    });
  }
  console.log(`  ✅ ${stores.length} stores`);

  // ── 3. Products ─────────────────────────────────────────────
  const products = readCSV('products.csv');
  for (const prod of products) {
    const category = await prisma.category.findUnique({
      where: { code: prod.categoryCode },
    });

    await prisma.product.upsert({
      where: { code: prod.code },
      update: {},
      create: {
        code: prod.code,
        name: prod.name,
        description: prod.description || null,
        contentDescription: prod.contentDescription || null,
        rating: prod.rating ? parseFloat(prod.rating) : null,
        categoryId: category?.id || null,
      },
    });
  }
  console.log(`  ✅ ${products.length} products`);

  // ── 4. Stock & Prices ───────────────────────────────────────
  const stockPrices = readCSV('stock_and_prices.csv');
  for (const sp of stockPrices) {
    const product = await prisma.product.findUnique({ where: { code: sp.productCode } });
    const store = await prisma.store.findUnique({ where: { code: sp.storeCode } });

    if (product && store) {
      await prisma.stockAndPrice.upsert({
        where: {
          productId_storeId: { productId: product.id, storeId: store.id },
        },
        update: {},
        create: {
          productId: product.id,
          storeId: store.id,
          price: parseFloat(sp.price),
          stock: parseInt(sp.stock, 10),
          ranking: sp.ranking ? parseInt(sp.ranking, 10) : null,
        },
      });
    }
  }
  console.log(`  ✅ ${stockPrices.length} stock & price records`);

  // ── 5. Planograms ───────────────────────────────────────────
  const planograms = readCSV('planograms.csv');
  for (const pg of planograms) {
    const product = await prisma.product.findUnique({ where: { code: pg.productCode } });
    const store = await prisma.store.findUnique({ where: { code: pg.storeCode } });

    if (product && store) {
      await prisma.planogram.create({
        data: {
          productId: product.id,
          storeId: store.id,
          segment: pg.segment || null,
          shelf: pg.shelf || null,
          position: pg.position ? parseInt(pg.position, 10) : null,
          facing: pg.facing ? parseInt(pg.facing, 10) : null,
        },
      });
    }
  }
  console.log(`  ✅ ${planograms.length} planogram entries`);

  // ── 6. Promotions ───────────────────────────────────────────
  const promotions = readCSV('promotions.csv');
  for (const promo of promotions) {
    const product = await prisma.product.findUnique({ where: { code: promo.productCode } });
    const store = await prisma.store.findUnique({ where: { code: promo.storeCode } });

    if (product && store) {
      await prisma.promotion.create({
        data: {
          productId: product.id,
          storeId: store.id,
          title: promo.title,
          discount: promo.discount ? parseFloat(promo.discount) : null,
          startDate: new Date(promo.startDate),
          endDate: new Date(promo.endDate),
        },
      });
    }
  }
  console.log(`  ✅ ${promotions.length} promotions`);

  // ── 7. Users (passwords auto-hashed from email) ─────────────
  const users = readCSV('users.csv');
  for (const user of users) {
    const store = await prisma.store.findUnique({ where: { code: user.storeCode } });
    const passwordHash = await bcrypt.hash(user.email, 10);

    await prisma.user.upsert({
      where: { email: user.email },
      update: {},
      create: {
        email: user.email,
        firstname: user.firstname,
        lastname: user.lastname,
        passwordHash,
        role: user.role as any,
        storeId: store?.id || null,
      },
    });
  }
  console.log(`  ✅ ${users.length} users (password = bcrypt(email))`);

  console.log('🌱 Seeding complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
