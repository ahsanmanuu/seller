export interface CategoryGroup {
  label: string;
  categories: readonly string[];
}

export const MARKETPLACE_CATEGORY_GROUPS: readonly CategoryGroup[] = [
  {
    label: 'Major Marketplace Categories',
    categories: [
      'Mobiles & Tablets',
      'Electronics & Computers',
      'TV, Appliances & Electronics',
      "Men's Fashion & Apparel",
      "Women's Fashion & Sarees",
      "Kids' Fashion & Baby Care",
      'Footwear & Luggage',
      'Beauty, Personal Care & Grooming',
      'Home & Kitchen Appliances',
      'Home Decor & Furnishings',
      'Furniture & Lighting',
      'Grocery & Gourmet Foods',
      'Health, Wellness & Nutrition',
      'Sports, Fitness & Outdoors',
      'Toys, Games & Hobby',
      'Books, Media & Stationery',
      'Automotive & Two-Wheeler',
      'Jewelry, Watches & Eyewear',
      'Pet Supplies',
      'Musical Instruments & Audio',
      'Industrial, Tools & Hardware',
      'Garden & Outdoor Living',
      'Office Supplies & Printing',
    ],
  },
  {
    label: 'Artisan, Handloom & D2C Heritage Categories',
    categories: [
      'Brass Sculptures & Diyas',
      'Handloom Textiles & Sarees',
      'Heritage Paintings & Art',
      'Ceramics & Pottery',
      'Woodcraft & Carvings',
      'Eco-friendly Festive Decor',
      'Terracotta & Clay Artifacts',
      'Marble & Stone Inlay Art',
      'Dhokra & Metal Bell Craft',
      'Zari & Embroidery Apparel',
      'Handmade Jewelry & Silver',
      'Temple Jewelry & Silver Filigree',
      'Ayurvedic & Herbal Wellness',
      'Organic Spice & Pantry',
      'Organic Spices & Gourmet Food',
      'Leather Craft & Juttis',
      'Handcrafted Leather & Footwear',
      'Bespoke Home Furnishings',
      'Home Fragrances & Dhoop Samagri',
      'Handmade Paper & Stationery',
      'Heritage Crafts & Decor',
    ],
  },
] as const;

export const ALL_MARKETPLACE_CATEGORIES: string[] = Array.from(
  new Set(MARKETPLACE_CATEGORY_GROUPS.flatMap((group) => [...group.categories]))
);
