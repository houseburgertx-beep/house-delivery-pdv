import { PrismaClient } from "@prisma/client";
import crypto from "node:crypto";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding House 190 Hamburgueria...");

  const openingHours = [
    { day: "Segunda", open: "17:30", close: "23:30", active: true },
    { day: "Terça", open: "17:30", close: "23:30", active: true },
    { day: "Quarta", open: "17:30", close: "23:30", active: true },
    { day: "Quinta", open: "17:30", close: "23:30", active: true },
    { day: "Sexta", open: "17:30", close: "23:30", active: true },
    { day: "Sábado", open: "17:30", close: "23:30", active: true },
    { day: "Domingo", open: "17:30", close: "23:30", active: true },
  ];

  const store = await prisma.store.upsert({
    where: { slug: "house190hamburgueria" },
    update: {},
    create: {
      slug: "house190hamburgueria",
      name: "House 190 Hamburgueria",
      brandName: "Grupo House",
      description:
        "Burgers artesanais na brasa, smash crocantes, batatas especiais e combos exclusivos. Peça direto no nosso canal próprio!",
      logoUrl:
        "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=240&h=240&fit=crop",
      coverUrl:
        "https://images.unsplash.com/photo-1550547660-d9450f859349?w=1400&h=500&fit=crop",
      primaryColor: "#dc2626",
      whatsapp: "5573999990000",
      instagram: "house190hamburgueria",
      city: "Teixeira de Freitas",
      state: "BA",
      address: "Av. Marechal Castelo Branco, 190 - Centro",
      isOpen: true,
      deliveryEnabled: true,
      pickupEnabled: true,
      minOrderDelivery: 1999,
      minOrderPickup: 1000,
      prepTimeMin: 30,
      prepTimeMax: 45,
      openingHoursJson: JSON.stringify(openingHours),
      takeatChannelTag: "site-proprio",
      takeatPdvChannelTag: "pdv-proprio",
      autoSendToTakeat: true,
    },
  });

  // Check if already seeded
  const existingCategories = await prisma.category.count({
    where: { storeId: store.id },
  });
  if (existingCategories > 0) {
    console.log("Seed already exists. Skipping duplicate seed.");
    return;
  }

  // Payment methods (on delivery)
  const pmCash = await prisma.paymentMethod.create({
    data: {
      storeId: store.id,
      name: "Dinheiro (na entrega)",
      type: "CASH",
      acceptsChange: true,
      forDelivery: true,
      forPickup: true,
      takeatPaymentMethodId: 161,
    },
  });

  const pmPix = await prisma.paymentMethod.create({
    data: {
      storeId: store.id,
      name: "Pix (na entrega / maquininha)",
      type: "PIX_ON_DELIVERY",
      acceptsChange: false,
      forDelivery: true,
      forPickup: true,
      takeatPaymentMethodId: 162,
    },
  });

  const pmCredit = await prisma.paymentMethod.create({
    data: {
      storeId: store.id,
      name: "Cartão de Crédito (maquininha)",
      type: "CREDIT_CARD",
      acceptsChange: false,
      forDelivery: true,
      forPickup: true,
      takeatPaymentMethodId: 163,
    },
  });

  await prisma.paymentMethod.create({
    data: {
      storeId: store.id,
      name: "Cartão de Débito (maquininha)",
      type: "DEBIT_CARD",
      acceptsChange: false,
      forDelivery: true,
      forPickup: true,
      takeatPaymentMethodId: 164,
    },
  });

  // Delivery zones
  const zoneCentro = await prisma.deliveryZone.create({
    data: {
      storeId: store.id,
      neighborhood: "Centro",
      city: "Teixeira de Freitas",
      state: "BA",
      feeCents: 600,
      etaMin: 25,
      etaMax: 40,
    },
  });

  const zoneBelaVista = await prisma.deliveryZone.create({
    data: {
      storeId: store.id,
      neighborhood: "Bela Vista",
      city: "Teixeira de Freitas",
      state: "BA",
      feeCents: 800,
      etaMin: 30,
      etaMax: 45,
    },
  });

  await prisma.deliveryZone.createMany({
    data: [
      {
        storeId: store.id,
        neighborhood: "Jardim Caraípe",
        city: "Teixeira de Freitas",
        state: "BA",
        feeCents: 900,
        etaMin: 35,
        etaMax: 50,
      },
      {
        storeId: store.id,
        neighborhood: "Monte Castelo",
        city: "Teixeira de Freitas",
        state: "BA",
        feeCents: 800,
        etaMin: 30,
        etaMax: 45,
      },
      {
        storeId: store.id,
        neighborhood: "Recanto do Lago",
        city: "Teixeira de Freitas",
        state: "BA",
        feeCents: 1000,
        etaMin: 35,
        etaMax: 55,
      },
      {
        storeId: store.id,
        neighborhood: "São Lourenço",
        city: "Teixeira de Freitas",
        state: "BA",
        feeCents: 1200,
        etaMin: 40,
        etaMax: 60,
      },
    ],
  });

  // Coupons
  await prisma.coupon.createMany({
    data: [
      {
        storeId: store.id,
        code: "HOUSE10",
        type: "PERCENT",
        value: 10,
        minOrderCents: 3000,
        maxUses: 500,
        isActive: true,
      },
      {
        storeId: store.id,
        code: "BEMVINDO",
        type: "FIXED",
        value: 800,
        minOrderCents: 3500,
        maxUses: 200,
        isActive: true,
      },
      {
        storeId: store.id,
        code: "FRETEGRATIS",
        type: "FREE_DELIVERY",
        value: 0,
        minOrderCents: 5000,
        maxUses: 300,
        isActive: true,
      },
    ],
  });

  // Complement groups
  const groupPonto = await prisma.complementGroup.create({
    data: {
      storeId: store.id,
      name: "Ponto da carne",
      description: "Escolha como prefere seu burger",
      minSelect: 1,
      maxSelect: 1,
      sortOrder: 1,
      options: {
        create: [
          { name: "Ao ponto da casa (suculento)", priceCents: 0, sortOrder: 1 },
          { name: "Bem passado", priceCents: 0, sortOrder: 2 },
          { name: "Mal passado", priceCents: 0, sortOrder: 3 },
        ],
      },
    },
  });

  const groupCombo = await prisma.complementGroup.create({
    data: {
      storeId: store.id,
      name: "Transforme em Combo",
      description: "Acompanha batata individual + refri lata",
      minSelect: 0,
      maxSelect: 1,
      sortOrder: 2,
      options: {
        create: [
          {
            name: "+ Batata P + Coca-Cola Lata",
            priceCents: 1490,
            sortOrder: 1,
          },
          {
            name: "+ Batata P + Coca-Cola Zero Lata",
            priceCents: 1490,
            sortOrder: 2,
          },
          {
            name: "+ Batata P + Guaraná Lata",
            priceCents: 1390,
            sortOrder: 3,
          },
        ],
      },
    },
  });

  const groupAdicionais = await prisma.complementGroup.create({
    data: {
      storeId: store.id,
      name: "Adicionais",
      description: "Turbine seu burger (até 5 itens)",
      minSelect: 0,
      maxSelect: 5,
      sortOrder: 3,
      options: {
        create: [
          { name: "Blend 160g extra", priceCents: 1100, maxQuantity: 3, sortOrder: 1 },
          { name: "Bacon crocante", priceCents: 600, maxQuantity: 3, sortOrder: 2 },
          { name: "Cheddar cremoso", priceCents: 500, maxQuantity: 3, sortOrder: 3 },
          { name: "Cebola caramelizada", priceCents: 400, maxQuantity: 2, sortOrder: 4 },
          { name: "Ovo caipira", priceCents: 350, maxQuantity: 2, sortOrder: 5 },
        ],
      },
    },
  });

  const groupRetirar = await prisma.complementGroup.create({
    data: {
      storeId: store.id,
      name: "Retirar ingredientes",
      description: "Sem custo adicional",
      minSelect: 0,
      maxSelect: 5,
      sortOrder: 4,
      options: {
        create: [
          { name: "Sem cebola", priceCents: 0, sortOrder: 1 },
          { name: "Sem picles", priceCents: 0, sortOrder: 2 },
          { name: "Sem salada", priceCents: 0, sortOrder: 3 },
          { name: "Sem molho da casa", priceCents: 0, sortOrder: 4 },
        ],
      },
    },
  });

  // Categories
  const catCampeoes = await prisma.category.create({
    data: {
      storeId: store.id,
      name: "Campeões de venda",
      imageUrl:
        "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=180&h=180&fit=crop",
      sortOrder: 1,
      takeatCategoryId: 10,
    },
  });

  const catBurgers = await prisma.category.create({
    data: {
      storeId: store.id,
      name: "Burgers Artesanais",
      imageUrl:
        "https://images.unsplash.com/photo-1553979459-d2229ba7433b?w=180&h=180&fit=crop",
      sortOrder: 2,
      takeatCategoryId: 11,
    },
  });

  const catCombos = await prisma.category.create({
    data: {
      storeId: store.id,
      name: "House BOX & Combos",
      imageUrl:
        "https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?w=180&h=180&fit=crop",
      sortOrder: 3,
      takeatCategoryId: 12,
    },
  });

  const catAcomp = await prisma.category.create({
    data: {
      storeId: store.id,
      name: "Acompanhamentos",
      imageUrl:
        "https://images.unsplash.com/photo-1576107232684-1279f390859f?w=180&h=180&fit=crop",
      sortOrder: 4,
      takeatCategoryId: 13,
    },
  });

  const catBebidas = await prisma.category.create({
    data: {
      storeId: store.id,
      name: "Bebidas",
      imageUrl:
        "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=180&h=180&fit=crop",
      sortOrder: 5,
      takeatCategoryId: 14,
    },
  });

  const catMolhos = await prisma.category.create({
    data: {
      storeId: store.id,
      name: "Molhos Extras",
      imageUrl:
        "https://images.unsplash.com/photo-1472476443507-c7a5948772fc?w=180&h=180&fit=crop",
      sortOrder: 6,
      takeatCategoryId: 15,
    },
  });

  // Products
  const pHouse190 = await prisma.product.create({
    data: {
      storeId: store.id,
      categoryId: catCampeoes.id,
      name: "House 190 Clássico",
      description:
        "Pão brioche selado na manteiga, blend bovino 160g na brasa, queijo cheddar duplo, bacon crocante, cebola caramelizada e maionese defumada da casa.",
      imageUrl:
        "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500&h=400&fit=crop",
      priceCents: 3690,
      promoPriceCents: 3190,
      isFeatured: true,
      sortOrder: 1,
      takeatProductId: 101,
      externalCode: "H190-CLAS",
    },
  });

  const pDoubleSmash = await prisma.product.create({
    data: {
      storeId: store.id,
      categoryId: catCampeoes.id,
      name: "Double Smash Bacon",
      description:
        "Dois smashs de 90g com crosta crocante, queijo americano derretido, tiras de bacon defumado, picles artesanal e molho House.",
      imageUrl:
        "https://images.unsplash.com/photo-1553979459-d2229ba7433b?w=500&h=400&fit=crop",
      priceCents: 3490,
      isFeatured: true,
      sortOrder: 2,
      takeatProductId: 102,
      externalCode: "H190-DSB",
    },
  });

  const pCheddarMelt = await prisma.product.create({
    data: {
      storeId: store.id,
      categoryId: catBurgers.id,
      name: "Cheddar Melt na Brasa",
      description:
        "Pão australiano macio, blend 160g grelhado no fogo, piscina de cheddar inglês cremoso e farofa de bacon crocante.",
      imageUrl:
        "https://images.unsplash.com/photo-1586190848861-99aa4a171e90?w=500&h=400&fit=crop",
      priceCents: 3590,
      sortOrder: 1,
      takeatProductId: 103,
      externalCode: "H190-CHED",
    },
  });

  const pCrispyChicken = await prisma.product.create({
    data: {
      storeId: store.id,
      categoryId: catBurgers.id,
      name: "House Crispy Chicken",
      description:
        "Sobrecoxa empanada super crocante, queijo prato, alface americana, tomate fresco e maionese de limão siciliano no brioche.",
      imageUrl:
        "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=500&h=400&fit=crop",
      priceCents: 2990,
      promoPriceCents: 2690,
      sortOrder: 2,
      takeatProductId: 104,
      externalCode: "H190-CHICK",
    },
  });

  const pBoxCasal = await prisma.product.create({
    data: {
      storeId: store.id,
      categoryId: catCombos.id,
      name: "House BOX Casal",
      description:
        "2 House 190 Clássicos + 1 Batata Suprema com Cheddar & Bacon + 2 Refris Lata + 2 Molhos da Casa.",
      imageUrl:
        "https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?w=500&h=400&fit=crop",
      priceCents: 8990,
      promoPriceCents: 7990,
      isFeatured: true,
      sortOrder: 1,
      takeatProductId: 201,
      externalCode: "H190-BOX2",
    },
  });

  const pBatata = await prisma.product.create({
    data: {
      storeId: store.id,
      categoryId: catAcomp.id,
      name: "Batata Suprema Cheddar & Bacon",
      description:
        "Porção generosa de batatas sequinhas cobertas com cheddar cremoso e cubos de bacon crocante.",
      imageUrl:
        "https://images.unsplash.com/photo-1576107232684-1279f390859f?w=500&h=400&fit=crop",
      priceCents: 2490,
      sortOrder: 1,
      takeatProductId: 301,
      externalCode: "H190-BATCB",
    },
  });

  await prisma.product.create({
    data: {
      storeId: store.id,
      categoryId: catAcomp.id,
      name: "Onion Rings Artesanais (10 un)",
      description:
        "Anéis de cebola empanados na farinha panko, acompanhados de molho barbecue defumado.",
      imageUrl:
        "https://images.unsplash.com/photo-1639024471283-03518883512d?w=500&h=400&fit=crop",
      priceCents: 1990,
      sortOrder: 2,
      takeatProductId: 302,
      externalCode: "H190-ONION",
    },
  });

  const pCoca = await prisma.product.create({
    data: {
      storeId: store.id,
      categoryId: catBebidas.id,
      name: "Coca-Cola Lata 350ml",
      description: "Bem gelada.",
      imageUrl:
        "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&h=400&fit=crop",
      priceCents: 700,
      sortOrder: 1,
      takeatProductId: 401,
      externalCode: "BEB-COCA350",
    },
  });

  await prisma.product.create({
    data: {
      storeId: store.id,
      categoryId: catBebidas.id,
      name: "Coca-Cola Zero Lata 350ml",
      description: "Bem gelada, zero açúcar.",
      imageUrl:
        "https://images.unsplash.com/photo-1554866585-cd94860890b7?w=500&h=400&fit=crop",
      priceCents: 700,
      sortOrder: 2,
      takeatProductId: 402,
      externalCode: "BEB-COCAZ350",
    },
  });

  await prisma.product.create({
    data: {
      storeId: store.id,
      categoryId: catMolhos.id,
      name: "Maionese Defumada da Casa (50ml)",
      description: "Receita exclusiva da House 190.",
      imageUrl:
        "https://images.unsplash.com/photo-1472476443507-c7a5948772fc?w=500&h=400&fit=crop",
      priceCents: 450,
      sortOrder: 1,
      takeatProductId: 501,
      externalCode: "MOL-DEF",
    },
  });

  // Link complements to burgers
  for (const burger of [pHouse190, pDoubleSmash, pCheddarMelt]) {
    await prisma.productComplementGroup.createMany({
      data: [
        { productId: burger.id, groupId: groupPonto.id, sortOrder: 1 },
        { productId: burger.id, groupId: groupCombo.id, sortOrder: 2 },
        { productId: burger.id, groupId: groupAdicionais.id, sortOrder: 3 },
        { productId: burger.id, groupId: groupRetirar.id, sortOrder: 4 },
      ],
    });
  }

  await prisma.productComplementGroup.createMany({
    data: [
      { productId: pCrispyChicken.id, groupId: groupCombo.id, sortOrder: 1 },
      { productId: pCrispyChicken.id, groupId: groupAdicionais.id, sortOrder: 2 },
      { productId: pCrispyChicken.id, groupId: groupRetirar.id, sortOrder: 3 },
    ],
  });

  // Sample orders for Kanban
  const customer1 = await prisma.customer.create({
    data: {
      storeId: store.id,
      name: "Lucas Ferreira",
      phone: "73999112233",
      addresses: {
        create: {
          street: "Rua Mauá",
          number: "245",
          neighborhood: "Centro",
          city: "Teixeira de Freitas",
          state: "BA",
          reference: "Próximo à Praça da Bíblia",
        },
      },
    },
  });

  await prisma.order.create({
    data: {
      code: "H190-1001",
      storeId: store.id,
      customerId: customer1.id,
      channel: "SITE",
      channelTag: "site-proprio",
      fulfillment: "delivery",
      status: "NEW",
      customerName: customer1.name,
      customerPhone: customer1.phone,
      addressJson: JSON.stringify({
        street: "Rua Mauá",
        number: "245",
        neighborhood: "Centro",
        city: "Teixeira de Freitas",
        state: "BA",
        reference: "Próximo à Praça da Bíblia",
      }),
      deliveryZoneId: zoneCentro.id,
      subtotalCents: 7080,
      deliveryFeeCents: 600,
      discountCents: 708,
      totalCents: 6972,
      couponCode: "HOUSE10",
      notes: "Caprichar no molho à parte",
      paymentMethodId: pmPix.id,
      paymentMethodName: pmPix.name,
      paymentType: pmPix.type,
      prepaid: false,
      idempotencyKey: crypto.randomUUID(),
      takeatSyncStatus: "MOCK_SYNCED",
      takeatOrderId: "TK-MOCK-1001",
      takeatSyncedAt: new Date(),
      items: {
        create: [
          {
            productId: pHouse190.id,
            name: pHouse190.name,
            takeatProductId: pHouse190.takeatProductId,
            externalCode: pHouse190.externalCode,
            quantity: 2,
            unitPriceCents: 3190,
            totalPriceCents: 6380,
            complementsJson: JSON.stringify([
              { name: "Ao ponto da casa (suculento)", quantity: 1, priceCents: 0 },
            ]),
          },
          {
            productId: pCoca.id,
            name: pCoca.name,
            takeatProductId: pCoca.takeatProductId,
            externalCode: pCoca.externalCode,
            quantity: 1,
            unitPriceCents: 700,
            totalPriceCents: 700,
          },
        ],
      },
      statusEvents: {
        create: {
          toStatus: "NEW",
          source: "SITE",
          note: "Pedido recebido pelo site próprio",
        },
      },
    },
  });

  await prisma.order.create({
    data: {
      code: "H190-1002",
      storeId: store.id,
      channel: "PDV",
      channelTag: "pdv-proprio",
      fulfillment: "delivery",
      status: "PREPARING",
      customerName: "Mariana Costa",
      customerPhone: "73998223344",
      addressJson: JSON.stringify({
        street: "Rua das Palmeiras",
        number: "88",
        neighborhood: "Bela Vista",
        city: "Teixeira de Freitas",
        state: "BA",
      }),
      deliveryZoneId: zoneBelaVista.id,
      subtotalCents: 7990,
      deliveryFeeCents: 800,
      discountCents: 0,
      totalCents: 8790,
      notes: "Pedido lançado via WhatsApp no PDV",
      paymentMethodId: pmCash.id,
      paymentMethodName: pmCash.name,
      paymentType: pmCash.type,
      prepaid: false,
      changeForCents: 10000,
      idempotencyKey: crypto.randomUUID(),
      takeatSyncStatus: "MOCK_SYNCED",
      takeatOrderId: "TK-MOCK-1002",
      takeatSyncedAt: new Date(),
      items: {
        create: [
          {
            productId: pBoxCasal.id,
            name: pBoxCasal.name,
            takeatProductId: pBoxCasal.takeatProductId,
            externalCode: pBoxCasal.externalCode,
            quantity: 1,
            unitPriceCents: 7990,
            totalPriceCents: 7990,
          },
        ],
      },
      statusEvents: {
        create: [
          { toStatus: "NEW", source: "PDV", note: "Lançado no PDV" },
          {
            fromStatus: "NEW",
            toStatus: "PREPARING",
            source: "ADMIN",
            note: "Aceito para preparo",
          },
        ],
      },
    },
  });

  await prisma.order.create({
    data: {
      code: "H190-1003",
      storeId: store.id,
      channel: "SITE",
      channelTag: "site-proprio",
      fulfillment: "pickup",
      status: "READY",
      customerName: "Rafael Mendes",
      customerPhone: "73997334455",
      subtotalCents: 5980,
      deliveryFeeCents: 0,
      discountCents: 0,
      totalCents: 5980,
      paymentMethodId: pmCredit.id,
      paymentMethodName: pmCredit.name,
      paymentType: pmCredit.type,
      prepaid: false,
      idempotencyKey: crypto.randomUUID(),
      takeatSyncStatus: "MOCK_SYNCED",
      takeatOrderId: "TK-MOCK-1003",
      takeatSyncedAt: new Date(),
      items: {
        create: [
          {
            productId: pDoubleSmash.id,
            name: pDoubleSmash.name,
            takeatProductId: pDoubleSmash.takeatProductId,
            externalCode: pDoubleSmash.externalCode,
            quantity: 1,
            unitPriceCents: 3490,
            totalPriceCents: 3490,
          },
          {
            productId: pBatata.id,
            name: pBatata.name,
            takeatProductId: pBatata.takeatProductId,
            externalCode: pBatata.externalCode,
            quantity: 1,
            unitPriceCents: 2490,
            totalPriceCents: 2490,
          },
        ],
      },
      statusEvents: {
        create: [
          { toStatus: "NEW", source: "SITE", note: "Pedido recebido" },
          { fromStatus: "NEW", toStatus: "PREPARING", source: "ADMIN" },
          { fromStatus: "PREPARING", toStatus: "READY", source: "ADMIN" },
        ],
      },
    },
  });

  console.log("Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
