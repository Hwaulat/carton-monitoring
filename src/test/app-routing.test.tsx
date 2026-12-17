import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it.each([
    "/",
    "/oee",
    "/carton-counting",
    "/carton-tracking",
    "/scan-transactions",
    "/carton-consumption",
    "/lot-detail",
    "/production-results",
    "/product-quality",
    "/robot-operations",
    "/maintenance",
    "/wms-upload",
    "/master-data",
  ])("registers the %s navigation destination", (path) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes(path);

    expect(matches.at(-1)?.routeId).toBe(path);
  });

  it.each(["/line-operation", "/settings"])("does not register the removed %s route", (path) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes(path).at(-1)?.routeId).not.toBe(path);
  });
});
