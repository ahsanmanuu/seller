/**
 * Central Route Resolver for Typed Storefront Links
 */

import { StorefrontTarget } from "../types/storeBuilder.js";

export class RouteRegistry {
  public static resolve(target: StorefrontTarget, storeSlug: string = "artisancrafts"): string {
    if (!target) return `/store/${storeSlug}`;

    switch (target.kind) {
      case "home":
        return `/store/${storeSlug}#hero`;
      case "product":
        return `/store/${storeSlug}/product/${target.productId}`;
      case "collection":
        return `/store/${storeSlug}#categories?cat=${target.collectionId}`;
      case "page":
        if (target.slug) return `/store/${storeSlug}/${target.slug.replace(/^\//, "")}`;
        return `/store/${storeSlug}/${target.pageId}`;
      case "policy":
        return `/store/${storeSlug}#policy-${target.policyKey}`;
      case "cart":
        return `/store/${storeSlug}#cart`;
      case "checkout":
        return `/store/${storeSlug}#checkout`;
      case "tracking":
        return target.orderId ? `/api/buyer/orders/track/${target.orderId}` : `/user/dashboard#orders`;
      case "external":
        return target.href.startsWith("http") ? target.href : `https://${target.href}`;
      default:
        return `/store/${storeSlug}`;
    }
  }
}

