// First guess for shops the user hasn't paid before; first match wins.
// Names must match the default categories in db/schema.sql.
const HINTS: [RegExp, string][] = [
  [/electric|bescom|tneb|tangedco|msedcl|mahavitaran|bses|tata power|adani e|uppcl|pspcl|discom|torrent power/i, "Electricity Bill"],
  [/indane|\bhp gas|bharat ?gas|mahanagar gas|indraprastha gas|gujarat gas|\bigl\b|jal board|water (board|supply|bill)|bwssb/i, "Gas / Water Bill"],
  [/\bjio(?!hotstar| ?mart)|airtel|\bvi\b|vodafone|bsnl|recharge|broadband|act fibernet/i, "Mobile / Internet"],
  [/insurance|\blic\b|policybazaar|\backo\b|star health/i, "Insurance"],
  [/irctc|indian railways|redbus|abhibus|makemytrip|goibibo|cleartrip|\bixigo|yatra|\bindigo\b|interglobe|air ?india|akasa|spicejet|ksrtc|msrtc|apsrtc|tsrtc|\bmetro rail/i, "Travel"],
  [/\boyo\b|oyo ?rooms|oravel|airbnb|booking\.com|agoda|treebo|fabhotel|zostel/i, "Hotel / Stay"],
  [/blinkit|zepto|bigbasket|instamart|dmart|jio ?mart|grocer/i, "Groceries"],
  [/swiggy|zomato|restaurant|cafe|dominos/i, "Dining Out"],
  [/uber|\bola\b|rapido/i, "Auto / Cab"],
  [/petrol|fuel|indian ?oil|bharat petroleum|\bhpcl|\bbpcl|\biocl/i, "Petrol / Fuel"],
  [/netflix|spotify|hotstar|prime video|youtube|google play|apple services/i, "Subscriptions"],
  [/bookmyshow|\bpvr\b|\binox\b/i, "Entertainment"],
  [/pharma|apollo|hospital|medic|1mg/i, "Medical"],
  [/cult\.?fit|\bgym\b|fitness/i, "Fitness"],
  [/nykaa(?! ?fashion)|salon|parlour/i, "Personal Care"],
  [/myntra|ajio|nykaa/i, "Clothing"],
  [/amazon|flipkart|meesho/i, "Shopping"],
];

export function categoryHint(merchant: string): string | null {
  return HINTS.find(([re]) => re.test(merchant))?.[1] ?? null;
}
