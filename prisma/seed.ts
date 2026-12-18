import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Inicializando loja House 190 Hamburgueria com cardápio zerado...");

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
        "Burgers artesanais na brasa. Faça seu pedido direto pelo nosso canal próprio!",
      logoUrl:
        "https://takeat-imgs.takeat.app/a36518185f52f5c566d0fdf1142f87ea.webp",
      coverUrl:
        "https://images.unsplash.com/photo-1550547660-d9450f859349?w=1400&h=500&fit=crop",
      primaryColor: "#e62429",
      whatsapp: "5573999990000",
      instagram: "house190hamburgueria",
      city: "Teixeira de Freitas",
      state: "BA",
      address: "Teixeira de Freitas - BA",
      isOpen: true,
      deliveryEnabled: true,
      pickupEnabled: true,
      minOrderDelivery: 1999,
      minOrderPickup: 1000,
      prepTimeMin: 35,
      prepTimeMax: 55,
      openingHoursJson: JSON.stringify(openingHours),
      takeatRestaurantId: "94485",
      takeatChannelTag: "site-proprio",
      takeatPdvChannelTag: "pdv-proprio",
      autoSendToTakeat: true,
    },
  });

  // Real Takeat payment methods (restaurant 94485)
  const existingPm = await prisma.paymentMethod.count({
    where: { storeId: store.id },
  });
  if (existingPm === 0) {
    await prisma.paymentMethod.createMany({
      data: [
        {
          storeId: store.id,
          name: "Dinheiro",
          type: "CASH",
          acceptsChange: true,
          forDelivery: true,
          forPickup: true,
          takeatPaymentMethodId: 161,
        },
        {
          storeId: store.id,
          name: "Pix (na entrega)",
          type: "PIX_ON_DELIVERY",
          acceptsChange: false,
          forDelivery: true,
          forPickup: true,
          takeatPaymentMethodId: 175,
        },
        {
          storeId: store.id,
          name: "Cartão de Crédito (maquininha)",
          type: "CREDIT_CARD",
          acceptsChange: false,
          forDelivery: true,
          forPickup: true,
          takeatPaymentMethodId: 162,
        },
        {
          storeId: store.id,
          name: "Cartão de Débito (maquininha)",
          type: "DEBIT_CARD",
          acceptsChange: false,
          forDelivery: true,
          forPickup: true,
          takeatPaymentMethodId: 163,
        },
      ],
    });
  }

  // Default delivery zone so delivery checkout works immediately
  const existingZones = await prisma.deliveryZone.count({
    where: { storeId: store.id },
  });
  if (existingZones === 0) {
    await prisma.deliveryZone.createMany({
      data: [
        {
          storeId: store.id,
          neighborhood: "Centro",
          city: "Teixeira de Freitas",
          state: "BA",
          feeCents: 600,
          etaMin: 30,
          etaMax: 45,
        },
      ],
    });
  }

  console.log("Loja inicializada com 0 categorias, 0 produtos e 0 pedidos!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
