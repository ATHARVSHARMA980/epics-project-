import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const MP_LISTINGS = [
  {
    sellerName: "Ramesh Patidar",
    crop: "Sharbati Wheat",
    quantity: 45,
    unit: "quintal",
    pricePerUnit: 2950,
    description:
      "Grade-A golden Sharbati wheat grown with minimal irrigation. Clean, sun-dried, ready for pickup from farm.",
    imageUrl: "/images/crops/wheat.svg",
    location: "Sehore, MP",
  },
  {
    sellerName: "Sunita Verma",
    crop: "Soybean (JS-9560)",
    quantity: 60,
    unit: "quintal",
    pricePerUnit: 4650,
    description:
      "High-oil yellow soybean harvest, machine-cleaned and moisture tested under 10%. Packed in 50 kg sacks.",
    imageUrl: "/images/crops/soybean.svg",
    location: "Ujjain, MP",
  },
  {
    sellerName: "Mohanlal Dhakad",
    crop: "Kabuli Chana",
    quantity: 25,
    unit: "quintal",
    pricePerUnit: 9200,
    description:
      "Bold-grain dollar chana (42-44 count) from Malwa black soil. Suitable for wholesale traders and millers.",
    imageUrl: "/images/crops/chana.svg",
    location: "Indore, MP",
  },
  {
    sellerName: "Devendra Patel",
    crop: "Toor Dal (Arhar)",
    quantity: 30,
    unit: "quintal",
    pricePerUnit: 7800,
    description:
      "Narsinghpur variety red gram with uniform grain size and low husk ratio. Fresh Rabi-Kharif transitional stock.",
    imageUrl: "/images/crops/toor.svg",
    location: "Narsinghpur, MP",
  },
  {
    sellerName: "Kamlesh Parmar",
    crop: "Red Onion",
    quantity: 80,
    unit: "quintal",
    pricePerUnit: 1850,
    description:
      "Well-cured Malwa red onions stored in ventilated kanda-chawl. Firm bulbs with good shelf life.",
    imageUrl: "/images/crops/onion.svg",
    location: "Dewas, MP",
  },
  {
    sellerName: "Harishankar Meena",
    crop: "Coriander (Dhaniya)",
    quantity: 18,
    unit: "quintal",
    pricePerUnit: 7400,
    description:
      "Aromatic green-grade eagle dhaniya seeds from Guna belt. Zero artificial colouring, graded and cleaned.",
    imageUrl: "/images/crops/coriander.svg",
    location: "Guna, MP",
  },
  {
    sellerName: "Rajeshwar Singh",
    crop: "Pusa Basmati Paddy",
    quantity: 55,
    unit: "quintal",
    pricePerUnit: 3600,
    description:
      "Long-grain aromatic paddy harvested along the Narmada command area. Moisture under 13%.",
    imageUrl: "/images/crops/paddy.svg",
    location: "Raisen, MP",
  },
  {
    sellerName: "Prakash Rathore",
    crop: "Garlic (Ooty/Desi)",
    quantity: 22,
    unit: "quintal",
    pricePerUnit: 6400,
    description:
      "Large-clove Mandsaur garlic bulbs, sorted into A and B grades. Direct farm gate pricing.",
    imageUrl: "/images/crops/garlic.svg",
    location: "Mandsaur, MP",
  },
];

async function main() {
  const existingCount = await prisma.product.count();
  if (existingCount > 0) {
    console.log(`Database already has ${existingCount} products. Skipping seed.`);
    return;
  }

  for (const item of MP_LISTINGS) {
    await prisma.product.create({ data: item });
  }

  console.log(`Seeded ${MP_LISTINGS.length} Madhya Pradesh produce listings.`);
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
