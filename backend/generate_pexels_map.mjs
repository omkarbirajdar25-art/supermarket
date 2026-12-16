import { mkdir, readFile, writeFile } from 'node:fs/promises';

const source = JSON.parse(await readFile('../supermarket-react/public/images/products/product_image_map.json', 'utf8'));
const slug = value => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const queryFor = name => {
  const value = name.toLowerCase();
  const queries = [
    [/apple/, 'red apples fresh fruit close up plain simple background'],
    [/banana/, 'ripe bananas fresh fruit bunch simple background'],
    [/orange/, 'fresh oranges whole and sliced fruit simple background'],
    [/grape/, 'fresh green grapes bunch simple background'],
    [/pomegranate/, 'whole pomegranate and seeds fruit simple background'],
    [/tomato/, 'fresh red tomatoes vegetables simple background'],
    [/potato/, 'fresh potatoes vegetables simple background'],
    [/onion/, 'fresh onions vegetables simple background'],
    [/spinach/, 'fresh spinach leaves bunch simple background'],
    [/capsicum/, 'fresh green capsicum pepper simple background'],
    [/milk/, 'plain milk bottle dairy product no logo simple background'],
    [/curd|yogurt/, 'plain bowl of curd yogurt dairy product simple background'],
    [/butter/, 'butter block on dish dairy product simple background'],
    [/paneer/, 'paneer cubes dairy food simple background'],
    [/cheese/, 'cheese slices dairy product simple background'],
    [/bread/, 'sliced whole wheat bread loaf simple background'],
    [/bun/, 'plain burger buns bakery product simple background'],
    [/croissant/, 'plain butter croissants bakery simple background'],
    [/rusk/, 'rusk toast slices bakery product simple background'],
    [/rice/, 'basmati rice grains in bowl simple background'],
    [/flour|atta/, 'wheat flour in bowl grains simple background'],
    [/dal|lentil/, 'toor dal lentils in bowl simple background'],
    [/oil/, 'plain bottle of sunflower cooking oil no logo simple background'],
    [/sugar/, 'white sugar in bowl simple background'],
    [/chip/, 'plain potato chips in bowl snack simple background'],
    [/peanut/, 'roasted peanuts in bowl snack simple background'],
    [/cookie/, 'oat cookies stack bakery snack simple background'],
    [/snack mix/, 'savory snack mix in bowl simple background'],
    [/chocolate/, 'dark chocolate bar pieces simple background'],
    [/drink/, 'plain orange fruit drink glass bottle no logo simple background'],
    [/tea/, 'green tea leaves and tea cup simple background'],
    [/coffee/, 'ground coffee beans and coffee cup simple background'],
    [/water/, 'clear sparkling water glass bottle no logo simple background'],
    [/juice/, 'mango juice glass and fruit simple background'],
    [/soap/, 'plain bathing soap bars no brand logo simple background'],
    [/shampoo/, 'plain shampoo bottle no logo simple background'],
    [/toothbrush/, 'plain toothbrush product no brand logo simple background'],
    [/lotion/, 'plain moisturizer lotion bottle no logo simple background'],
    [/hand wash/, 'plain liquid hand wash bottle no logo simple background'],
  ];
  return queries.find(([pattern]) => pattern.test(value))?.[1]
    ?? `${name.replace(/\b\d+\s*(?:kg|g|ml|l|pieces?|pack)\b/gi, '').trim()} grocery product photo simple background no brand logo`;
};

const mapping = Object.fromEntries(Object.keys(source).map(name => [name, {
  query: queryFor(name),
  filename: `${slug(name)}.webp`,
}]));
await mkdir('myapp/data', { recursive: true });
await writeFile('myapp/data/product_image_map.json', `${JSON.stringify(mapping, null, 2)}\n`);
console.log(`Mapped ${Object.keys(mapping).length} product names to Pexels queries and WebP filenames.`);
