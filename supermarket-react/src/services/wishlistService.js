import { appConfig } from '../config/appConfig';
import { apiEndpoints } from '../config/apiEndpoints';
import { apiRequest } from './apiClient';

export const wishlistService = {
  list: () => appConfig.useSeedData ? Promise.resolve(null) : apiRequest(apiEndpoints.wishlist),
  add: productId => appConfig.useSeedData ? Promise.resolve() : apiRequest(apiEndpoints.wishlist, { method: 'POST', body: { productId } }),
  remove: productId => appConfig.useSeedData ? Promise.resolve() : apiRequest(`${apiEndpoints.wishlist}?productId=${encodeURIComponent(productId)}`, { method: 'DELETE' }),
};
