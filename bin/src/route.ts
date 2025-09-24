#!/usr/bin/env bun
import fs from "fs";
import path from "path";
import * as parser from "@babel/parser";
import traverse from "@babel/traverse";
import * as t from "@babel/types";

const SRC_DIR = path.resolve(process.cwd(), "src");
const APP_ROUTES_FILE = path.join(SRC_DIR, "AppRoutes.tsx");

interface RouteNode {
  path: string;
  children: RouteNode[];
}

function getAttributePath(attrs: (t.JSXAttribute | t.JSXSpreadAttribute)[]) {
  const pathAttr = attrs.find(
    (attr) =>
      t.isJSXAttribute(attr) &&
      t.isJSXIdentifier(attr.name, { name: "path" })
  ) as t.JSXAttribute | undefined;

  if (pathAttr && t.isStringLiteral(pathAttr.value)) {
    return pathAttr.value.value;
  }
  return "";
}

/**
 * Rekursif baca node <Route> beserta anak-anaknya
 */
function extractRouteNodes(node: t.JSXElement): RouteNode | null {
  const opening = node.openingElement;

  if (!t.isJSXIdentifier(opening.name) || opening.name.name !== "Route") {
    return null;
  }

  const currentPath = getAttributePath(opening.attributes);

  // cari anak-anak <Route>
  const children: RouteNode[] = [];
  for (const child of node.children) {
    if (t.isJSXElement(child)) {
      const childNode = extractRouteNodes(child);
      if (childNode) children.push(childNode);
    }
  }

  return { path: currentPath, children };
}

/**
 * Flatten hasil rekursif jadi list path full
 */
function flattenRoutes(
  node: RouteNode,
  parentPath = ""
): Record<string, string> {
  const record: Record<string, string> = {};

  // gabung path parent + child
  let fullPath = node.path;
  if (fullPath) {
    if (parentPath) {
      if (fullPath === "/") {
        fullPath = parentPath;
      } else {
        fullPath = `${parentPath.replace(/\/$/, "")}/${fullPath.replace(
          /^\//,
          ""
        )}`;
      }
    }
    if (!fullPath.startsWith("/")) {
      fullPath = `/${fullPath}`;
    }
    record[fullPath] = fullPath;
  }

  for (const child of node.children) {
    Object.assign(record, flattenRoutes(child, fullPath || parentPath));
  }

  return record;
}

function extractRoutes(code: string): Record<string, string> {
  const ast = parser.parse(code, {
    sourceType: "module",
    plugins: ["typescript", "jsx"],
  });

  const routes: Record<string, string> = {};

  traverse(ast, {
    JSXElement(path) {
      const node = path.node;
      const opening = node.openingElement;
      if (t.isJSXIdentifier(opening.name) && opening.name.name === "Routes") {
        for (const child of node.children) {
          if (t.isJSXElement(child)) {
            const routeNode = extractRouteNodes(child);
            if (routeNode) {
              Object.assign(routes, flattenRoutes(routeNode));
            }
          }
        }
      }
    },
  });

  return routes;
}

export default function route() {
  if (!fs.existsSync(APP_ROUTES_FILE)) {
    console.error("❌ AppRoutes.tsx not found in src/");
    process.exit(1);
  }

  const code = fs.readFileSync(APP_ROUTES_FILE, "utf-8");
  const routes = extractRoutes(code);

  console.log("✅ Generated Routes:");
  console.log(routes);

  const outPath = path.join(SRC_DIR, "clientRoutes.ts");
  fs.writeFileSync(
    outPath,
    `// AUTO-GENERATED FILE\nconst clientRoutes = ${JSON.stringify(
      routes,
      null,
      2
    )} as const;\n\nexport default clientRoutes;`
  );
  console.log(`📄 clientRoutes.ts generated at ${outPath}`);
}
