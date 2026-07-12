import { PrismaClient, CartStatus, BillStatus } from '@prisma/client';

export async function getActiveCart(prisma: PrismaClient, userId: string) {
  let cart = await prisma.shoppingCart.findFirst({
    where: { userId, status: CartStatus.ACTIVE },
    include: { items: true }
  });

  if (!cart) {
    cart = await prisma.shoppingCart.create({
      data: { userId, status: CartStatus.ACTIVE },
      include: { items: true }
    });
  }
  return cart;
}

export async function addToCart(prisma: PrismaClient, userId: string, productCode: string, quantity: number) {
  const cart = await getActiveCart(prisma, userId);
  const product = await prisma.product.findUnique({ where: { code: productCode }, include: { stockAndPrices: true } });
  
  if (!product) throw new Error('Product not found');
  const price = product.stockAndPrices.length > 0 ? product.stockAndPrices[0].price : 0;

  const existingItem = cart.items.find(i => i.productCode === productCode);
  
  if (existingItem) {
    return prisma.shoppingCartItem.update({
      where: { id: existingItem.id },
      data: { quantity: existingItem.quantity + quantity }
    });
  } else {
    return prisma.shoppingCartItem.create({
      data: {
        cartId: cart.id,
        productCode,
        productName: product.name,
        quantity,
        unitPrice: price!
      }
    });
  }
}

export async function removeFromCart(prisma: PrismaClient, cartId: string, itemId: string) {
  return prisma.shoppingCartItem.delete({
    where: { id: itemId }
  });
}

export async function checkoutCart(prisma: PrismaClient, cartId: string, userId: string, paymentMethod: string) {
  const cart = await prisma.shoppingCart.findUnique({ where: { id: cartId }, include: { items: true } });
  if (!cart || cart.items.length === 0) throw new Error('Cart is empty or not found');

  const subtotal = cart.items.reduce((acc, item) => acc + (item.quantity * item.unitPrice), 0);
  const tax = subtotal * 0.19; // 19% VAT for Germany example
  const total = subtotal + tax;

  // Create Bill
  const bill = await prisma.bill.create({
    data: {
      userId,
      status: BillStatus.PAID,
      paymentMethod,
      subtotal,
      tax,
      total,
      items: {
        create: cart.items.map(item => ({
          productCode: item.productCode,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          total: item.quantity * item.unitPrice
        }))
      }
    }
  });

  // Update Cart Status
  await prisma.shoppingCart.update({
    where: { id: cartId },
    data: {
      status: CartStatus.CHECKED_OUT,
      generatedBillId: bill.id
    }
  });

  return bill;
}
