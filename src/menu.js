// Names and prices: SOUL By Dair on Zomato, read 26 December 2026. Descriptions reworded from the listing.
// d: 'v' veg, 'n' non-veg, '' not marked
export const MENU = [
  { id: 'chicken', name: 'Chicken burgers', short: 'Chicken', bg: '#e23a22', fg: '#ffe9b8', star: 'nash2', note: 'Fried thigh or slow-grilled mince, always on buns made in house.', items: [
    ['classic', 'The Classic', 449, 'n', 'Fried thigh, house bun, house sauces'], ['classic2', 'The Classic Double', 699, 'n', 'Two fried thighs, same bun'],
    ['cheesy', 'Cheesy Juicy Crispy', 479, 'n', 'Fried thigh loaded with cheese sauce'], ['cheesy2', 'Cheesy Juicy Crispy Double', 729, 'n', 'Two thighs, more cheese sauce'],
    ['korean', 'Korean Chicken', 479, 'n', 'Crispy thigh tossed in house gochujang'], ['korean2', 'Korean Double Chicken', 729, 'n', 'Two thighs in gochujang'],
    ['nash', 'Nashville Hot Fried', 479, 'n', 'Dipped in signature hot oil. Spicy'], ['nash2', 'Nashville Hot Fried Double', 729, 'n', 'Two thighs in signature hot oil. Spicy'],
    ['grill', 'Grill Master', 439, 'n', 'Minced chicken, slow-grilled, sauced'], ['grill2', 'Grill Master Double', 699, 'n', 'Two grilled patties']] },
  { id: 'beef', name: 'Beef burgers', short: 'Beef', bg: '#4a1a12', fg: '#f6b13a', star: 'dd', note: 'Balls of ground beef, smashed flat on the grill and cheesed on every layer.', items: [
    ['onion', "Soul's Onion Smash", 549, 'n', 'Two patties smashed with onions, double cheese'], ['smash', "Soul's Smash", 539, 'n', 'Two smashed patties, double cheese, signature sauce'],
    ['trinity', 'The Holy Trinity', 619, 'n', 'Three smashed patties, cheese on each'], ['dd', 'The Double Double', 689, 'n', 'Two plus two: four patties, cheese between'],
    ['steak', 'The Steakhouse Supreme', 519, 'n', 'Steak ground in house, American steakhouse style'], ['steak2', 'Ultimate Steakhouse Supreme', 689, 'n', 'Two in-house ground steak patties']] },
  { id: 'fries', name: 'Fries, loaded', short: 'Fries', bg: '#f28f1b', fg: '#3a120c', star: 'lnash', note: 'Thick cut, skin on. Salted plain or buried.', items: [
    ['fries', 'Classic Fries', 209, 'v', 'Thick cut, skin on, salted'], ['spiced', 'Soul Spiced Fries', 219, 'v', 'House spice blend'], ['cfries', 'Cheesy Loaded Fries', 269, 'v', 'Cheese and sauces'],
    ['lchick', 'Chicken Loaded Fries', 399, 'n', 'Classic fried chicken pops on top'], ['lsweet', 'Sweet Chilli Chicken Loaded Fries', 409, 'n', 'Sweet chilli chicken, sauces'], ['lkorean', 'Korean Chicken Loaded Fries', 409, 'n', 'Korean fried chicken pops'],
    ['lsmash', 'Smash Supreme Loaded Fries', 439, 'n', 'Smashed beef, double cheese'], ['lnash', "Soul's Nashville Chicken Loaded Fries", 499, 'n', 'Nashville fried chicken pops'], ['lshrimp', 'Shrimply Loaded Fries', 519, 'n', 'Crispy fried shrimp, signature sauce']] },
  { id: 'pops', name: 'Pops', short: 'Pops', bg: '#f6b9b4', fg: '#7c1410', star: 'pkorean', note: 'Bite-size Southern fried chicken, by the cup. One of them is shrimp.', items: [
    ['pclassic', 'Classic Pops', 329, 'n', 'Southern fried, no mess'], ['pcheesy', 'Cheesy Pops', 289, 'n', 'Cheese seasoning, signature sauces'], ['pmessy', 'Messy Pops', 349, 'n', 'Loaded with signature sauces'],
    ['pangry', 'Angry Pops', 399, 'n', 'Nashville hot seasoning'], ['pkorean', 'Korean Pops', 399, 'n', 'Tossed in Korean sauce'], ['psweet', 'Sweet Chill Pops', 399, 'n', 'Sweet chilli seasoning'], ['pshrimp', 'Shrimply The Best', 429, 'n', 'Crispy fried shrimp, signature sauce']] },
  { id: 'veg', name: 'Veg burgers and a cookie', short: 'Veg & cookie', bg: '#2f7d4a', fg: '#ffe9b8', star: 'paneer', note: 'Two burgers without the bird, and one very large cookie.', items: [
    ['potato', 'Potato Paradise', 379, 'v', 'Aloo and corn tikki with a cheesy centre'], ['paneer', 'Paneer Tikka Triumph', 389, 'v', 'Paneer grilled in creamy tikka sauce'], ['cookie', 'Giant Milk Chocochunk Cookies', 239, '', 'Soft, chewy, puddles of milk chocolate']] },
  { id: 'cold', name: 'Shakes and mojitos', short: 'Drinks', bg: '#1176ad', fg: '#fff1cf', star: 'blue', note: 'Something thick, something fizzy, or just water.', items: [
    ['coffee', 'Cold Coffee', 229, '', 'The classic'], ['biscoff', 'Thick Biscoff', 399, '', 'The thickest shake here'], ['nutella', 'Signature Nutella Shake', 379, '', 'Creamy, heavy on the Nutella'],
    ['blue', 'Blue Lagoon', 139, '', 'Mojito'], ['lime', 'Lime Mint', 179, '', 'Mojito'], ['passion', 'Passionate In Blu', 139, '', 'Mojito'], ['rasp', 'Raspberry', 139, '', 'Mojito'], ['melon', 'Watermelon', 139, '', 'Mojito'], ['water', 'Soul Water Bottle', 40, '', '750 ml']] },
];
export const ITEM = Object.fromEntries(MENU.flatMap(c => c.items.map(([k, name, price, diet, note]) => [k, { k, name, price, diet, note }])));
