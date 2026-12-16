import productPhotoManifest from "./productPhotoManifest.json";

const productPhotoPaths = {
  apples: "/images/products/apples.jpg",
  bananas: "/images/products/bananas.jpg",
  rice: "/images/products/basmati-rice.jpg",
  spinach: "/images/products/spinach.jpg",
  milk: "/images/products/toned-milk.jpg",
  bread: "/images/products/whole-wheat-bread.jpg",
  tomatoes: "/images/products/tomatoes.jpg",
};

const productPhotosByName = new Map([
  ["apples", productPhotoPaths.apples],
  ["kashmiri red apples 1kg", productPhotoPaths.apples],
  ["basmati rice", productPhotoPaths.rice],
  ["india gate basmati rice 5kg", productPhotoPaths.rice],
  ["bananas", productPhotoPaths.bananas],
  ["cavendish bananas (6 pcs)", productPhotoPaths.bananas],
  ["spinach", productPhotoPaths.spinach],
  ["toned milk", productPhotoPaths.milk],
  ["amul taaza toned milk 1l", productPhotoPaths.milk],
  ["whole wheat bread", productPhotoPaths.bread],
  ["harvest gold brown bread", productPhotoPaths.bread],
  ["tomatoes", productPhotoPaths.tomatoes],
  ["organic roma tomatoes 1kg", productPhotoPaths.tomatoes],
]);

export function getProductPhoto(product) {
  const uploadedImage = typeof product?.image === "string" ? product.image : product?.image?.url;
  if (uploadedImage) return uploadedImage;
  const productName = String(product?.name || "").trim();
  const manifestName = Object.keys(productPhotoManifest).find(name => name.toLocaleLowerCase() === productName.toLocaleLowerCase());
  if (manifestName) return `/images/products/${productPhotoManifest[manifestName]}`;
  return productPhotosByName.get(productName.toLocaleLowerCase()) || "";
}
