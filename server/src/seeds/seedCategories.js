import Category from "../models/Category.js";
const categories = [
    {
        name: "Grocery Pickup",
        slug: "grocery-pickup",
        description: "Help seniors collect groceries.",
        included: ["Collecting groceries", "Delivering groceries"],
        notIncluded: ["Medical care", "Heavy lifting"]
    },
    {
        name: "Pharmacy Pickup",
        slug: "pharmacy-pickup",
        description: "Help seniors collect prescriptions.",
        included: ["Collecting prescriptions", "Delivery"],
        notIncluded: ["Medical advice", "Administering medication"]
    },
    {
        name: "Light Chores",
        slug: "light-chores",
        description: "Help seniors with light household tasks.",
        included: ["Tidying up", "Light cleaning"],
        notIncluded: ["Heavy lifting", "Medical care"]
    },
    {
        name: "Accompanied Walks",
        slug: "accompanied-walks",
        description: "Provide companionship during walks.",
        included: ["Walking together", "Companionship"],
        notIncluded: ["Physical therapy", "Medical care"]
    }
];
export async function seedCategories() {
    for (const categoryData of categories) {
        await Category.updateOne(
            { slug: categoryData.slug },
            { $setOnInsert: categoryData },
            { upsert: true }
        );
    }
    console.log("Categories seeded successfully.");
}

