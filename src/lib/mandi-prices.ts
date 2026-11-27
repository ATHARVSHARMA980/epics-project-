export interface MandiPriceEntry {
  crop: string;
  aliases: string[];
  mandi: string;
  minPricePerQuintal: number;
  modalPricePerQuintal: number;
  maxPricePerQuintal: number;
  unit: string;
  updatedNote: string;
}

export const MOCK_MANDI_PRICES: MandiPriceEntry[] = [
  {
    crop: "Sharbati Wheat",
    aliases: ["wheat", "gehu", "gehun", "sharbati"],
    mandi: "Sehore Krishi Upaj Mandi",
    minPricePerQuintal: 2650,
    modalPricePerQuintal: 2920,
    maxPricePerQuintal: 3250,
    unit: "quintal",
    updatedNote: "Mock MP mandi reference rate",
  },
  {
    crop: "Soybean",
    aliases: ["soybean", "soyabean", "soya"],
    mandi: "Ujjain Mandi",
    minPricePerQuintal: 4350,
    modalPricePerQuintal: 4620,
    maxPricePerQuintal: 4810,
    unit: "quintal",
    updatedNote: "Mock MP mandi reference rate",
  },
  {
    crop: "Chana (Chickpea)",
    aliases: ["chana", "chickpea", "gram", "kabuli chana", "desi chana"],
    mandi: "Indore Mandi",
    minPricePerQuintal: 5800,
    modalPricePerQuintal: 6350,
    maxPricePerQuintal: 9100,
    unit: "quintal",
    updatedNote: "Mock MP mandi reference rate",
  },
  {
    crop: "Toor Dal (Arhar)",
    aliases: ["toor", "tuar", "arhar", "pigeon pea", "toor dal"],
    mandi: "Narsinghpur Mandi",
    minPricePerQuintal: 7200,
    modalPricePerQuintal: 7750,
    maxPricePerQuintal: 8250,
    unit: "quintal",
    updatedNote: "Mock MP mandi reference rate",
  },
  {
    crop: "Red Onion",
    aliases: ["onion", "pyaz", "kanda", "red onion"],
    mandi: "Dewas Mandi",
    minPricePerQuintal: 1400,
    modalPricePerQuintal: 1850,
    maxPricePerQuintal: 2250,
    unit: "quintal",
    updatedNote: "Mock MP mandi reference rate",
  },
  {
    crop: "Coriander (Dhaniya)",
    aliases: ["coriander", "dhaniya", "dhania"],
    mandi: "Guna Mandi",
    minPricePerQuintal: 6800,
    modalPricePerQuintal: 7350,
    maxPricePerQuintal: 8100,
    unit: "quintal",
    updatedNote: "Mock MP mandi reference rate",
  },
  {
    crop: "Paddy (Dhan)",
    aliases: ["paddy", "rice", "dhan", "basmati", "basmati paddy"],
    mandi: "Raisen Mandi",
    minPricePerQuintal: 2450,
    modalPricePerQuintal: 3450,
    maxPricePerQuintal: 3850,
    unit: "quintal",
    updatedNote: "Mock MP mandi reference rate",
  },
  {
    crop: "Garlic (Lahsun)",
    aliases: ["garlic", "lahsun", "lasun"],
    mandi: "Mandsaur Mandi",
    minPricePerQuintal: 5100,
    modalPricePerQuintal: 6300,
    maxPricePerQuintal: 7900,
    unit: "quintal",
    updatedNote: "Mock MP mandi reference rate",
  },
  {
    crop: "Maize (Makka)",
    aliases: ["maize", "corn", "makka"],
    mandi: "Chhindwara Mandi",
    minPricePerQuintal: 2050,
    modalPricePerQuintal: 2260,
    maxPricePerQuintal: 2420,
    unit: "quintal",
    updatedNote: "Mock MP mandi reference rate",
  },
  {
    crop: "Mustard (Sarson)",
    aliases: ["mustard", "sarson", "rai"],
    mandi: "Morena Mandi",
    minPricePerQuintal: 5150,
    modalPricePerQuintal: 5480,
    maxPricePerQuintal: 5820,
    unit: "quintal",
    updatedNote: "Mock MP mandi reference rate",
  },
];

export function getMandiPrices(cropQuery: string): {
  found: boolean;
  query: string;
  matches: MandiPriceEntry[];
  message: string;
} {
  const q = cropQuery.trim().toLowerCase();
  if (!q) {
    return {
      found: false,
      query: cropQuery,
      matches: [],
      message: "Please specify a crop name.",
    };
  }

  const matches = MOCK_MANDI_PRICES.filter(
    (entry) =>
      entry.crop.toLowerCase().includes(q) ||
      entry.aliases.some((alias) => alias.includes(q) || q.includes(alias))
  );

  if (matches.length === 0) {
    return {
      found: false,
      query: cropQuery,
      matches: [],
      message: `No mock mandi price data found for "${cropQuery}". Available sample crops include Wheat, Soybean, Chana, Toor Dal, Onion, Coriander, Paddy, Garlic, Maize, and Mustard.`,
    };
  }

  return {
    found: true,
    query: cropQuery,
    matches,
    message: `Found ${matches.length} MP mandi reference price(s) for "${cropQuery}".`,
  };
}
