/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as adminContent from "../adminContent.js";
import type * as adminCustomers from "../adminCustomers.js";
import type * as adminDashboard from "../adminDashboard.js";
import type * as adminInventory from "../adminInventory.js";
import type * as adminMessages from "../adminMessages.js";
import type * as adminOffers from "../adminOffers.js";
import type * as adminOrders from "../adminOrders.js";
import type * as adminPayments from "../adminPayments.js";
import type * as adminProducts from "../adminProducts.js";
import type * as adminReviews from "../adminReviews.js";
import type * as adminSettings from "../adminSettings.js";
import type * as auth from "../auth.js";
import type * as authNode from "../authNode.js";
import type * as catalog from "../catalog.js";
import type * as content from "../content.js";
import type * as files from "../files.js";
import type * as http from "../http.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_catalog from "../lib/catalog.js";
import type * as lib_orders from "../lib/orders.js";
import type * as lib_pricing from "../lib/pricing.js";
import type * as lib_validators from "../lib/validators.js";
import type * as messages from "../messages.js";
import type * as orders from "../orders.js";
import type * as payments from "../payments.js";
import type * as paymentsNode from "../paymentsNode.js";
import type * as reviews from "../reviews.js";
import type * as seed from "../seed.js";
import type * as wishlist from "../wishlist.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  adminContent: typeof adminContent;
  adminCustomers: typeof adminCustomers;
  adminDashboard: typeof adminDashboard;
  adminInventory: typeof adminInventory;
  adminMessages: typeof adminMessages;
  adminOffers: typeof adminOffers;
  adminOrders: typeof adminOrders;
  adminPayments: typeof adminPayments;
  adminProducts: typeof adminProducts;
  adminReviews: typeof adminReviews;
  adminSettings: typeof adminSettings;
  auth: typeof auth;
  authNode: typeof authNode;
  catalog: typeof catalog;
  content: typeof content;
  files: typeof files;
  http: typeof http;
  "lib/auth": typeof lib_auth;
  "lib/catalog": typeof lib_catalog;
  "lib/orders": typeof lib_orders;
  "lib/pricing": typeof lib_pricing;
  "lib/validators": typeof lib_validators;
  messages: typeof messages;
  orders: typeof orders;
  payments: typeof payments;
  paymentsNode: typeof paymentsNode;
  reviews: typeof reviews;
  seed: typeof seed;
  wishlist: typeof wishlist;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
